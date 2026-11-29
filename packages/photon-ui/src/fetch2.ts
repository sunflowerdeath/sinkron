export type ResultType<T, E = Error> =
    | { isOk: true; value: T }
    | { isOk: false; error: E }

const Result = {
    ok: <T, E>(value: T): ResultType<T, E> => ({ isOk: true, value }),
    err: <T, E>(error: E): ResultType<T, E> => ({ isOk: false, error }),
}

export type FetchError =
    // | { kind: "request_aborted"; message: string; details: any }
    | { kind: "request_error"; message: string; details: any }
    | { kind: "response_parse_error"; message: string; details: any }
    | { kind: "response_error"; response: Response }

const parseResponseAsJson = async (
    response: Response,
): Promise<ResultType<object, FetchError>> => {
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
        return Result.ok(await response.json())
    } catch (e) {
        return Result.err({
            kind: "response_parse_error",
            message: "Couldn't parse server response as JSON",
            details: { originalError: e, response },
        })
    }
}

const fetch2 = async (
    request: Promise<Response>,
): Promise<ResultType<Response, FetchError>> => {
    let response: Response | undefined = undefined
    try {
        response = await request
    } catch (e) {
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
    request: Promise<Response>,
) : Promise<ResultType<T, FetchError>> => {
    const res = await fetch2(request)
    if (res.isOk) {
        const parseRes = await parseResponseAsJson(res.value)
        if (!parseRes.isOk) return parseRes
        return Result.ok(parseRes.value as T)
    } else {
        return res
    }
}

export { Result, parseResponseAsJson, fetch2, fetchJson }
