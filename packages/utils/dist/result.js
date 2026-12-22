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
export { Result };
