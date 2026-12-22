const join = (...segments)=>segments.filter((s)=>0 !== s.length).map((segment, index)=>{
        let clean = segment.replace(/\/$/, "");
        if (index > 0) clean = clean.replace(/^\//, "");
        return clean;
    }).filter((s)=>0 !== s.length).join("/");
export { join };
