import {
    makeObservable,
    observable,
    observableShallow,
    observableRef,
} from "mobx"

import { type FetchSinkronError, FileApi } from "./fileApi"
import { type FileSource, CHUNK_SIZE } from "./fileSource"
import { type SinkronError } from "./protocol"
import { ExponentialBackoff } from "./utils/exponentialBackoff"

export type UploadInProgress = {
    kind: "in_progress"
    isInitialized: boolean
    chunksUploaded: number
}

export type UploadError =
    | { code: "chunk_read_error" }
    | SinkronError
    | { code: "unexpected_server_error"; error: any }
    | { code: "upload_aborted" }

export type UploadFailed = {
    kind: "failed"
    error: UploadError
}

export type UploadCompleted = { kind: "completed" }

export type UploadStatus = UploadInProgress | UploadFailed | UploadCompleted

const INITIAL_STATUS: UploadStatus = {
    kind: "in_progress",
    isInitialized: false,
    chunksUploaded: 0,
}

enum IterationResult {
    // Upload is not yet finished
    InProgress,
    // Upload have been finished, and queue should process next item
    Finished,
    // Operation couldn't be performed and it's needed to retry it with
    // an exponential backoff
    NeedRetry,
    // Item doesn't need any processing and should be skipped
    Skip,
}

export type AddFileProps = {
    id: string
    colId: string
    size: number
    source: FileSource
    onComplete: (status: UploadStatus) => void
}

class UploadQueueItem {
    id: string
    colId: string
    size: number
    source: FileSource
    onComplete: (status: UploadStatus) => void
    status: UploadStatus

    constructor(props: AddFileProps) {
        const { id, colId, size, source, onComplete } = props
        this.id = id
        this.colId = colId
        this.size = size
        this.source = source
        this.onComplete = onComplete
        this.status = { ...INITIAL_STATUS }

        makeObservable(this, {
            status: observableRef,
        })
    }
}

class UploadQueue {
    // All items including pending, successfully completed and failed
    items: Map<string, UploadQueueItem> = new Map()

    pendingItems: UploadQueueItem[] = []
    currentItem?: UploadQueueItem

    isRunning = false
    fileApi: FileApi
    exponentialBackoff: ExponentialBackoff

    constructor(fileApi: FileApi) {
        this.fileApi = fileApi
        this.exponentialBackoff = new ExponentialBackoff({
            initialTimeout: 333,
            maxTimeout: 10000,
        })

        makeObservable(this, {
            items: observableShallow,
            isRunning: observable,
        })
    }

    getStatus(id: string): UploadStatus | undefined {
        return this.items.get(id)?.status
    }

    add(props: AddFileProps) {
        // Already added
        if (this.items.has(props.id)) return

        const item = new UploadQueueItem(props)
        this.items.set(props.id, item)
        this.pendingItems.push(item)

        if (!this.isRunning) this.start()
    }

    remove(fileId: string) {
        this.items.delete(fileId)

        const index = this.pendingItems.findIndex((item) => item.id === fileId)
        if (index !== -1) this.pendingItems.splice(index, 1)

        if (this.currentItem?.id === fileId) {
            this.currentItem = undefined
            this.exponentialBackoff.reset()
        }
    }

    start() {
        if (this.isRunning) return
        this.isRunning = true
        this.performIteration()
    }

    stop() {
        this.isRunning = false
        this.exponentialBackoff.reset()
    }

    async performIteration() {
        if (!this.isRunning) return

        let currentItem = this.currentItem
        if (currentItem === undefined) {
            const nextItem = this.pendingItems.shift()
            if (nextItem !== undefined) {
                currentItem = this.currentItem = nextItem
            } else {
                // Queue is empty
                this.isRunning = false
                return
            }
        }

        const result = await this.performItemIteration(currentItem)

        switch (result) {
            case IterationResult.InProgress:
                this.exponentialBackoff.reset()
                this.performIteration()
                break
            case IterationResult.Finished:
                // Checks that current item have not beed cancelled
                if (currentItem === this.currentItem) {
                    currentItem.onComplete(currentItem.status)
                }
                this.currentItem = undefined
                this.exponentialBackoff.reset()
                this.performIteration()
                break
            case IterationResult.NeedRetry:
                this.exponentialBackoff.schedule(() => {
                    this.performIteration()
                })
                break
            case IterationResult.Skip:
                this.currentItem = undefined
                this.performIteration()
                break
        }
    }

    handleItemUploadError(
        item: UploadQueueItem,
        error: FetchSinkronError,
    ): IterationResult {
        switch (error.kind) {
            case "request_aborted":
                item.status = {
                    kind: "failed",
                    error: { code: "upload_aborted" },
                }
                return IterationResult.Finished
            case "request_error":
                return IterationResult.NeedRetry
            case "response_parse_error":
                item.status = {
                    kind: "failed",
                    error: {
                        code: "unexpected_server_error",
                        error,
                    },
                }
                return IterationResult.Finished
            case "response_error":
                // Server responds but with an unknown error
                return IterationResult.NeedRetry
            case "server_error":
                item.status = { kind: "failed", error: error.error }
                return IterationResult.Finished
        }
    }

    async performItemIteration(
        item: UploadQueueItem,
    ): Promise<IterationResult> {
        const { id, colId, size, status } = item

        // Unexpected status, should skip
        if (status.kind !== "in_progress") return IterationResult.Skip

        // Initialize upload
        if (!status.isInitialized) {
            let res = await this.fileApi.initFileUpload({
                colId,
                fileId: id,
                size,
            })
            if (!res.isOk) {
                return this.handleItemUploadError(item, res.error)
            }

            // Initialized successfully
            status.isInitialized = true
            return IterationResult.InProgress
        }

        // Upload the next file chunk
        const chunkNumber = status.chunksUploaded + 1
        const data = await item.source.getChunk(chunkNumber)
        if (data === null) {
            item.status = {
                kind: "failed",
                error: { code: "chunk_read_error" },
            }
            return IterationResult.Finished
        }

        const res = await this.fileApi.uploadFileChunk({
            colId,
            fileId: id,
            chunkNumber,
            data: new Blob([data]),
        })
        if (!res.isOk) {
            return this.handleItemUploadError(item, res.error)
        }

        // Chunk uploaded succesfully
        status.chunksUploaded += 1
        const totalChunks = Math.ceil(item.size / CHUNK_SIZE)
        if (status.chunksUploaded === totalChunks) {
            item.status = { kind: "completed" }
            return IterationResult.Finished
        } else {
            return IterationResult.InProgress
        }
    }
}

export { UploadQueue }
