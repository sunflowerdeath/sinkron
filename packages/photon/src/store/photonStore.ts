import { SinkronClient, SinkronCollection, ItemFile } from "@sinkron/client"
import { Api } from "@sinkron/utils/api"
import { autoRetry } from "@sinkron/utils/autoRetry"
import { join } from "@sinkron/utils/join"
import { parseISO } from "date-fns"
import { LoroDoc, LoroMap } from "loro-crdt"
import { makeObservable, autorun, toJS } from "mobx"
import { Logger } from "pino"

import { User } from "../entities"
import { env } from "../env"
import { RootStore } from "./rootStore"
import { Timeline } from "./timeline"

export type PhotonStoreProps = {
    rootStore: RootStore
    logger: Logger<string>
    user: User
}

// Data generated on the server after upload
type GeneratedData = {
    format: PhotoFormat
    height: number
    width: number
    original: string // Uuid
    timelinePreview: string // Uuid
    fullscreenPreview: string // Uuid
}

export enum PhotoStatus {
    NotUploaded,
    Uploaded,
    Error,
}

export type PhotoFormat = "png" | "jpeg"

export type PhotoData = {
    createdAt: Date | undefined
    status: PhotoStatus
    size: number | undefined
    urls: {
        local: string | undefined
        original: string | undefined
        timelinePreview: string | undefined
        fullscreenPreview: string | undefined
    }
    generated: GeneratedData | undefined
}

const photoUrl = (id: string, format: PhotoFormat) =>
    join(env.urls.sinkron.api, `files/${id}.${format}`)

const extractPhotoData = (doc: LoroDoc, files: Map<string, ItemFile>) => {
    const data: PhotoData = {
        createdAt: undefined,
        status: PhotoStatus.NotUploaded,
        size: undefined,
        urls: {
            local: undefined,
            original: undefined,
            timelinePreview: undefined,
            fullscreenPreview: undefined,
        },
        generated: undefined,
    }

    const createdAt = doc.getMap("root").get("created_at")
    if (typeof createdAt === "string") {
        data.createdAt = parseISO(createdAt)
    }

    const value = doc.getMap("root").get("generated")
    if (value instanceof LoroMap) {
        const generated = value.toJSON() as GeneratedData
        data.generated = generated
        data.urls.original = photoUrl(generated.original, generated.format)
        data.urls.timelinePreview = photoUrl(generated.timelinePreview, "jpeg")
        data.urls.fullscreenPreview = photoUrl(
            generated.fullscreenPreview,
            "jpeg",
        )
    }

    // Set status & local url (if present) based on the first file
    let firstFile = files.values().next().value
    if (firstFile) {
        data.size = firstFile.props.size
        if (firstFile.source !== null) {
            data.urls.local = firstFile.source.url()
        }
        if (firstFile.status.kind === "created") {
            data.status = PhotoStatus.Uploaded
            // Set original url manually to first file, when file is uploaded
            // but server-data is not yet generated
            if (data.urls.original === undefined) {
                data.urls.original = photoUrl(firstFile.props.id, "jpeg")
                // TODO detect format from file content type?
            }
        } else if (firstFile.status.kind === "failed") {
            data.status = PhotoStatus.Error
        }
    }

    return data
}

class PhotonStore {
    rootStore: RootStore
    user: User
    api: Api
    logger: Logger<string>
    client: SinkronClient
    collection: SinkronCollection<PhotoData>
    isUserFetched = false
    stopFetchUser?: () => void
    timeline: Timeline

    constructor(props: PhotonStoreProps) {
        const { user, rootStore, logger } = props
        this.rootStore = rootStore
        this.logger = logger
        this.api = new Api({
            baseUrl: env.urls.app.api,
            onAuthFailed: () => this.logout(),
        })
        this.user = user

        this.client = new SinkronClient({
            wsUrl: env.urls.sinkron.ws,
            apiUrl: env.urls.sinkron.api,
            authToken: rootStore.auth.authToken!,
        })
        const col = `users/${this.user.id}`
        this.collection = this.client.collection({
            col,
            extractData: extractPhotoData,
        })

        this.timeline = new Timeline(this.collection, {
            sectionHeaderHeight: 40,
            columnGap: 20,
            minColumnWidth: 200,
            minColumns: 2,
            maxColumns: 4,
        })

        makeObservable(this, {
            user: true,
        })

        autorun(() => {
            const json = JSON.stringify(toJS(this.user))
            localStorage.setItem("photon-user", json)
        })
    }

    async fetchUser() {
        this.stopFetchUser?.()
        this.stopFetchUser = autoRetry(async (retry) => {
            this.logger.debug("Fetching user...")

            const fetchUserRes = await this.api.fetchJson<User>("profile")
            if (!fetchUserRes.isOk) {
                this.logger.error(
                    { error: fetchUserRes.error },
                    "Couldn't fetch user",
                )
                retry()
                return
            }
            this.updateUser(fetchUserRes.value)
            this.isUserFetched = true
            this.logger.info("Fetch user success")
        })
    }

    updateUser(user: User) {
        this.user = user
    }

    logout() {
        this.rootStore.logout()
    }

    dispose() {
        this.stopFetchUser?.()
        this.stopFetchUser = undefined
    }
}

export { PhotonStore }
