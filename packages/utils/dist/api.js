import { fetchResult, parseResponseAsJson } from "./fetch.js";
import { join } from "./join.js";
import { Result } from "./result.js";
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
    const res = await fetchResult(url, {
        credentials: "include",
        ...options
    });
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
        credentials: "include",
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
export { Api, fetchApi, fetchApiJson };
