const join = (...segments: string[]) =>
    segments
        .filter((s) => s.length !== 0) // Remove empty strings
        .map((segment, index) => {
            // Remove trailing slash from all segments
            let clean = segment.replace(/\/$/, "")
            // Remove leading slash from all segments except the first one
            if (index > 0) clean = clean.replace(/^\//, "")
            return clean
        })
        // Catch cases where a segment was just "/"
        .filter((s) => s.length !== 0)
        .join("/")

export { join }
