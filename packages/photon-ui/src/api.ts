import {
    fetchJson,
    FetchError,
    parseResponseAsJson,
    Result,
    ResultType,
} from "./utils/fetch"

const AUTH_HEADER = "x-photon-auth-token"

export interface ApiErrorResponse {
    error: { message: string; code: string } & { [key: string]: any }
}

const isApiErrorResponse = (
    data: object | undefined,
): data is ApiErrorResponse =>
    data !== undefined && "error" in data && typeof data.error === "object"

type ApiError =
    | FetchError
    | { kind: "response_api_error"; code: string; message: string }

export type ApiProps = {
    baseUrl?: string
    getToken: () => string | undefined
    unauthorizedCallback?: () => void
}

export type FetchParams = {
    method?: "GET" | "POST"
    url: string
    body?: { [key: string]: any }
    // signal?: AbortSignal
    headers?: { [key: string]: string }
}

class Api {
    baseUrl = ""
    getToken!: () => string | undefined
    unauthorizedCallback?: () => void

    constructor(props: ApiProps) {
        Object.assign(this, props)
    }

    async fetch<T extends object>(
        params: FetchParams,
    ): Promise<ResultType<T, ApiError>> {
        const { url, headers, body, method } = params

        const reqHeaders = {
            ...headers,
            "content-type": "application/json",
        }
        const token = this.getToken()
        if (token) reqHeaders[AUTH_HEADER] = token

        const res = await fetchJson<T>(this.baseUrl + url, {
            method,
            headers: reqHeaders,
            body: JSON.stringify(body),
        })
        if (!res.isOk) {
            if (res.error.kind === "response_error") {
                const parseRes = await parseResponseAsJson(res.error.response)
                if (!parseRes.isOk) return parseRes
                if (isApiErrorResponse(parseRes.value)) {
                    // TODO handle auth error
                    return Result.err({
                        kind: "response_api_error",
                        ...parseRes.value.error,
                    })
                } else {
                    // original response error
                    return res
                }
            }
        }
        return res
    }
}

export { Api }
