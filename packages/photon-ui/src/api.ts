import {
    fetchJson,
    FetchError,
    parseResponseAsJson,
    Result,
    ResultType,
} from "./fetch2"

const AUTH_HEADER = "x-photon-auth-token"

export interface ApiErrorResponse {
    error: { message: string } & { [key: string]: any }
}

const isApiErrorResponse = (data: object | undefined): data is ApiError =>
    data !== undefined && "error" in data && typeof data.error === "object"

type ApiError =
    | FetchError
    | { kind: "response_api_error"; code: string; message: string }

export interface ApiProps {
    baseUrl?: string
    getToken: () => string | undefined
    unauthorizedCallback?: () => void
}

export interface FetchParams {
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
        const request = fetch(this.baseUrl + url, {
            method,
            headers: {
                ...headers,
                "content-type": "application/json",
                [AUTH_HEADER]: this.getToken()!, // TODO
            },
            body: JSON.stringify(body),
        })
        const res = await fetchJson<T>(request)
        if (!res.isOk) {
            if (res.error.kind === "response_error") {
                const parseRes = await parseResponseAsJson(res.error.response)
                if (!parseRes.isOk) return parseRes
                if (isApiErrorResponse(parseRes.value)) {
                    return Result.err({
                        ...parseRes.value,
                        kind: "response_api_error",
                    })
                } else {
                    // original response error
                    return res
                }
            }
        }
        return res
    }

    // fetch<T extends object>(params: FetchParams) {
    // const { url, headers, ...rest } = params
    // const token = this.getToken()
    // const fetchParams = {
    // ...rest,
    // url: this.baseUrl + url,
    // headers: token
    // ? { ...headers, [authTokenHeader]: token }
    // : headers
    // }
    // return fetch2<T>(fetchParams).catch((error: FetchError) => {
    // // TODO handle http 401
    // if (error.kind === "http" && isApiError(error.data)) {
    // throw new FetchError({
    // kind: "application",
    // message: error.data.error.message,
    // data: error.data.error
    // })
    // }
    // throw error
    // })
    // }
}

export { Api }
