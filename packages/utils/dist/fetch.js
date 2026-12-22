import { Result } from "./result.js";
const parseResponseAsJson = async (response)=>{
    const contentType = response.headers.get("content-type");
    const isJson = contentType && -1 !== contentType.indexOf("application/json");
    if (!isJson) return Result.err({
        kind: "response_parse_error",
        message: "Invalid server response",
        details: {
            response
        }
    });
    try {
        return Result.ok(await response.json());
    } catch (e) {
        return Result.err({
            kind: "response_parse_error",
            message: "Invalid server response",
            details: {
                originalError: e,
                response
            }
        });
    }
};
const isAbortError = (e)=>e instanceof DOMException && "AbortError" === e.name;
const fetchResult = async (url, options)=>{
    const request = fetch(url, options);
    let response;
    try {
        response = await request;
    } catch (e) {
        if (e instanceof Error && isAbortError(e)) return Result.err({
            kind: "request_aborted",
            message: "Request was aborted",
            details: {
                originalError: e
            }
        });
        return Result.err({
            kind: "request_error",
            message: "Couldn't send request",
            details: {
                originalError: e,
                response
            }
        });
    }
    if (response.ok) return Result.ok(response);
    else return Result.err({
        kind: "response_error",
        message: "Error server response",
        response
    });
};
export { fetchResult, parseResponseAsJson };
