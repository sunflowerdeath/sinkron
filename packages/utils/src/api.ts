import { FetchError, parseResponseAsJson, fetchResult } from "./fetch"
import { join } from "./join"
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
    const res = await fetchResult(url, {
        credentials: "include",
        ...options,
    })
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

export type JsonRequestInit = Omit<RequestInit, "body"> & {
    body: object
}

// Fetch that sends data in JSON and expects to receive JSON response
const fetchApiJson = async <T extends object>(
    url: string,
    options?: JsonRequestInit,
): Promise<ResultType<T, FetchApiError>> => {
    const { body, headers, ...rest } = options || {}
    const reqHeaders = {
        ...headers,
        "content-type": "application/json",
    }
    const res = await fetchApi(url, {
        credentials: "include",
        body: JSON.stringify(body),
        headers: reqHeaders,
        ...rest,
    })
    if (res.isOk) {
        return await parseResponseAsJson<T>(res.value)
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
        const res = await fetchApi(join(this.baseUrl, url), options)
        if (!res.isOk) {
            const error = res.error
            if (error.kind === "api_error" && error.code === "auth_failed") {
                this.onAuthFailed?.()
            }
        }
        return res
    }

    async fetchJson<T extends object>(
        url: string,
        options?: JsonRequestInit,
    ): Promise<ResultType<T, FetchApiError>> {
        const res = await fetchApiJson<T>(join(this.baseUrl, url), options)
        if (!res.isOk) {
            const error = res.error
            if (error.kind === "api_error" && error.code === "auth_failed") {
                this.onAuthFailed?.()
            }
        }
        return res
    }
}

export { fetchApi, fetchApiJson, Api }
