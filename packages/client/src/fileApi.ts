import {
    fetchResult,
    FetchError,
    parseResponseAsJson,
} from "@sinkron/utils/fetch"
import { type ResultType, Result } from "@sinkron/utils/result"

import { SinkronError } from "./protocol"

type InitFileUpload = {
    colId: string
    fileId: string
    size: number
}

type UploadFileChunk = {
    colId: string
    fileId: string
    chunkNumber: number
    data: Blob
}

type FileApiProps = {
    url: string
    authToken: string
}

type SinkronErrorResponse = {
    error: SinkronError
}

const isSinkronErrorResponse = (data: any): data is SinkronErrorResponse =>
    typeof data === "object" &&
    "error" in data &&
    typeof data.error === "object"

export type FetchSinkronError =
    | FetchError
    | { kind: "server_error"; error: SinkronError }

// Fetch that recognizes Sinkron error format, to distinguish it from other
// types of error responses
const fetchSinkronApi = async (
    url: string,
    options?: RequestInit,
): Promise<ResultType<Response, FetchSinkronError>> => {
    const res = await fetchResult(url, options)
    if (!res.isOk && res.error.kind === "response_error") {
        const parseRes = await parseResponseAsJson<SinkronError>(
            res.error.response,
        )
        if (!parseRes.isOk) return parseRes
        if (isSinkronErrorResponse(parseRes.value)) {
            const error = parseRes.value.error
            return Result.err({ kind: "server_error", error })
        }
    }
    // original response error
    return res
}

const AUTH_HEADER = "x-sinkron-auth-token"

class FileApi {
    url: string
    authToken: string

    constructor(props: FileApiProps) {
        this.url = props.url
        this.authToken = props.authToken
    }

    async initFileUpload(
        props: InitFileUpload,
    ): Promise<ResultType<undefined, FetchSinkronError>> {
        let res = await fetchSinkronApi(`${this.url}/files/init_file_upload`, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                [AUTH_HEADER]: this.authToken,
            },
            body: JSON.stringify(props),
        })
        if (!res.isOk) return res
        return Result.ok(undefined)
    }

    async uploadFileChunk(
        props: UploadFileChunk,
    ): Promise<ResultType<undefined, FetchSinkronError>> {
        const query = new URLSearchParams({
            colId: props.colId,
            fileId: props.fileId,
            chunkNumber: String(props.chunkNumber),
        }).toString()
        const url = `${this.url}/files/upload_file_chunk?${query}`
        const res = await fetchSinkronApi(url, {
            method: "POST",
            headers: {
                "content-type": "application/octet-stream",
                [AUTH_HEADER]: this.authToken,
            },
            body: props.data,
        })
        if (!res.isOk) return res
        return Result.ok(undefined)
    }
}

export { FileApi }
