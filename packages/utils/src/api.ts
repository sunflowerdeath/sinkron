import { FetchError, parseResponseAsJson, fetchResult } from "./fetch"
import { ResultType, Result } from "./result"

export interface ApiErrorResponse {
    error: { message: string; code: string } & { [key: string]: any }
}

const isApiErrorResponse = (
    data: object | undefined,
): data is ApiErrorResponse =>
    data !== undefined && "error" in data && typeof data.error === "object"

export type FetchApiError =
    | FetchError
    | { kind: "api_error"; code: string; message: string }

// Fetch that recognizes API error responses, to distinguish them from
// other unknown types of errors.
const fetchApi = async (
    url: string,
    options?: RequestInit,
): Promise<ResultType<Response, FetchApiError>> => {
    const res = await fetchResult(url, options)
    if (res.isOk) {
        return res
    } else {
        if (res.error.kind === "response_error") {
            const parseRes = await parseResponseAsJson(res.error.response)
            if (!parseRes.isOk) return parseRes
            if (isApiErrorResponse(parseRes.value)) {
                const error = parseRes.value.error
                return Result.err({ kind: "api_error", ...error })
            }
        }
        // original response error
        return res
    }
}

export type JsonRequestInit<T extends object> = Omit<RequestInit, "body"> & {
    body: T
}

// Fetch that sends data in JSON and expects to receive JSON response
const fetchApiJson = async <Req extends object, Res extends object>(
    url: string,
    options?: JsonRequestInit<Req>,
): Promise<ResultType<Res, FetchApiError>> => {
    const { body, headers, ...rest } = options || {}
    const reqHeaders = {
        ...headers,
        "content-type": "application/json",
    }
    const res = await fetchApi(url, {
        body: JSON.stringify(body),
        headers: reqHeaders,
        ...rest,
    })
    if (res.isOk) {
        return await parseResponseAsJson<Res>(res.value)
    } else {
        return res
    }
}

export type ApiProps = {
    baseUrl: string
    onAuthFailed?: () => void
}

// Class that wraps fetch, adding base api url and global "auth_failed" handler
class Api {
    baseUrl: string
    onAuthFailed?: () => void

    constructor(props: ApiProps) {
        const { baseUrl, onAuthFailed } = props
        this.baseUrl = baseUrl
        this.onAuthFailed = onAuthFailed
    }

    async fetch(url: string, options?: RequestInit) {
        let res = await fetchApi(this.baseUrl + url, options)
        if (!res.isOk) {
            let error = res.error
            if (error.kind === "api_error" && error.code === "auth_failed") {
                this.onAuthFailed?.()
            }
        }
        return res
    }

    async fetchJson<Req extends object, Res extends object>(
        url: string,
        options?: JsonRequestInit<Req>,
    ): Promise<ResultType<Res, FetchApiError>> {
        let res = await fetchApiJson<Req, Res>(this.baseUrl + url, options)
        if (!res.isOk) {
            let error = res.error
            if (error.kind === "api_error" && error.code === "auth_failed") {
                this.onAuthFailed?.()
            }
        }
        return res
    }
}

export { fetchApi, fetchApiJson, Api }
