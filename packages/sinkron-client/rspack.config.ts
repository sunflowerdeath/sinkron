import path from "node:path"

import { defineConfig } from "@rspack/cli"

const isProduction = process.env.NODE_ENV === "production"
const src = path.resolve(__dirname, "src")

const rules = [
    {
        test: /\.ts$/,
        include: [src],
        use: [
            {
                loader: "builtin:swc-loader",
                options: {
                    jsc: { parser: { syntax: "typescript" } },
                },
            },
        ],
    },
]

export default defineConfig({
    entry: {
        main: "./src/index.ts",
    },
    output: {
        path: path.resolve(__dirname, "./build"),
        library: { type: "module" },
        module: true,
    },
    mode: isProduction ? "production" : "development",
    // target: "node",
    externals: ["loro-crdt", "mobx"],
    resolve: {
        extensions: [".js", ".ts"],
    },
    module: { rules },
    devtool: "cheap-module-source-map",
    optimization: {
        minimize: false,
    },
})
