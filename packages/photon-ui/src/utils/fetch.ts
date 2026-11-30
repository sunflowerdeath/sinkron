export type ResultType<T, E = Error> =
    | { isOk: true; value: T }
    | { isOk: false; error: E }

const Result = {
    ok: <T, E>(value: T): ResultType<T, E> => ({ isOk: true, value }),
    err: <T, E>(error: E): ResultType<T, E> => ({ isOk: false, error }),
}

export type FetchError =
    | { kind: "request_aborted"; message: string; details: any }
    | { kind: "request_error"; message: string; details: any }
    | { kind: "response_parse_error"; message: string; details: any }
    | { kind: "response_error"; response: Response }

const parseResponseAsJson = async <T extends object = object>(
    response: Response,
): Promise<ResultType<T, FetchError>> => {
    const contentType = response.headers.get("content-type")
    const isJson = contentType && contentType.indexOf("application/json") !== -1
    if (!isJson) {
        return Result.err({
            kind: "response_parse_error",
            message:
                "Couldn't parse server response as JSON: " +
                "response doesn't have application/json content-type header",
            details: { response },
        })
    }
    try {
        return Result.ok((await response.json()) as T)
    } catch (e) {
        return Result.err({
            kind: "response_parse_error",
            message: "Couldn't parse server response as JSON",
            details: { originalError: e, response },
        })
    }
}

const isAbortError = (e: Error) =>
    e instanceof DOMException && e.name === "AbortError"

const fetchResult = async (
    url: string,
    options?: RequestInit,
): Promise<ResultType<Response, FetchError>> => {
    const request = fetch(url, options)
    let response: Response | undefined = undefined
    try {
        response = await request
    } catch (e) {
        if (isAbortError(e)) {
            return Result.err({
                kind: "request_aborted",
                message: "Request was aborted",
                details: { originalError: e },
            })
        }
        return Result.err({
            kind: "request_error",
            message: "Couldn't send request",
            details: { originalError: e, response },
        })
    }
    if (response.ok) {
        return Result.ok(response)
    } else {
        return Result.err({ kind: "response_error", response })
    }
}

const fetchJson = async <T extends object>(
    url: string,
    options?: RequestInit,
): Promise<ResultType<T, FetchError>> => {
    const res = await fetchResult(url, options)
    if (!res.isOk) return res
    return await parseResponseAsJson<T>(res.value)
}

export { Result, parseResponseAsJson, fetchResult, fetchJson }
