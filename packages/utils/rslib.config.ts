import { defineConfig } from "@rslib/core"

export default defineConfig({
    lib: [{ format: "esm", syntax: "es2021" }],
    output: {
        target: "web",
    },
    syntax: "es2021",
    bundle: false,
    dts: true,
})
