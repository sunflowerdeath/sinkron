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
export { autoRetry };
