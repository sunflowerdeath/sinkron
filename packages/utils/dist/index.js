const Result = {
    ok: (value)=>({
            isOk: true,
            value
        }),
    err: (error)=>({
            isOk: false,
            error
        })
};
const parseResponseAsJson = async (response)=>{
    const contentType = response.headers.get("content-type");
    const isJson = contentType && -1 !== contentType.indexOf("application/json");
    if (!isJson) return Result.err({
        kind: "response_parse_error",
        message: "Couldn't parse server response as JSON: response doesn't have application/json content-type header",
        details: {
            response
        }
    });
    try {
        return Result.ok(await response.json());
    } catch (e) {
        return Result.err({
            kind: "response_parse_error",
            message: "Couldn't parse server response as JSON",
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
        response
    });
};
function _define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
const isApiErrorResponse = (data)=>void 0 !== data && "error" in data && "object" == typeof data.error;
const fetchApi = async (url, options)=>{
    const res = await fetchResult(url, options);
    if (res.isOk) return res;
    else {
        if ("response_error" === res.error.kind) {
            const parseRes = await parseResponseAsJson(res.error.response);
            if (!parseRes.isOk) return parseRes;
            if (isApiErrorResponse(parseRes.value)) {
                const error = parseRes.value.error;
                return Result.err({
                    kind: "api_error",
                    ...error
                });
            }
        }
        return res;
    }
};
const fetchApiJson = async (url, options)=>{
    const { body, headers, ...rest } = options || {};
    const reqHeaders = {
        ...headers,
        "content-type": "application/json"
    };
    const res = await fetchApi(url, {
        body: JSON.stringify(body),
        headers: reqHeaders,
        ...rest
    });
    if (res.isOk) return await parseResponseAsJson(res.value);
    else return res;
};
class Api {
    async fetch(url, options) {
        let res = await fetchApi(this.baseUrl + url, options);
        if (!res.isOk) {
            let error = res.error;
            if ("api_error" === error.kind && "auth_failed" === error.code) this.onAuthFailed?.();
        }
        return res;
    }
    async fetchJson(url, options) {
        let res = await fetchApiJson(this.baseUrl + url, options);
        if (!res.isOk) {
            let error = res.error;
            if ("api_error" === error.kind && "auth_failed" === error.code) this.onAuthFailed?.();
        }
        return res;
    }
    constructor(props){
        _define_property(this, "baseUrl", void 0);
        _define_property(this, "onAuthFailed", void 0);
        const { baseUrl, onAuthFailed } = props;
        this.baseUrl = baseUrl;
        this.onAuthFailed = onAuthFailed;
    }
}
export { Api, Result, fetchApi, fetchApiJson, fetchResult, parseResponseAsJson };
