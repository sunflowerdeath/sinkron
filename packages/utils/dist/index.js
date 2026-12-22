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
const join = (...segments)=>segments.filter((s)=>0 !== s.length).map((segment, index)=>{
        let clean = segment.replace(/\/$/, "");
        if (index > 0) clean = clean.replace(/^\//, "");
        return clean;
    }).filter((s)=>0 !== s.length).join("/");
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
        const res = await fetchApi(join(this.baseUrl, url), options);
        if (!res.isOk) {
            const error = res.error;
            if ("api_error" === error.kind && "auth_failed" === error.code) this.onAuthFailed?.();
        }
        return res;
    }
    async fetchJson(url, options) {
        const res = await fetchApiJson(join(this.baseUrl, url), options);
        if (!res.isOk) {
            const error = res.error;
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
const defaultProps = {
    initialTimeout: 333,
    maxTimeout: 10000
};
const autoRetry = (cb, props = {})=>{
    const { initialTimeout, maxTimeout } = {
        ...defaultProps,
        ...props
    };
    let timeout = initialTimeout;
    let timer;
    let isStopped = false;
    const retry = ()=>{
        if (isStopped) return;
        timer = setTimeout(()=>cb(retry), timeout);
        timeout = Math.min(maxTimeout, 2 * timeout);
    };
    cb(retry);
    const stop = ()=>{
        isStopped = true;
        clearTimeout(timer);
    };
    return stop;
};
export { Api, Result, autoRetry, fetchApi, fetchApiJson, fetchResult, join, parseResponseAsJson };
