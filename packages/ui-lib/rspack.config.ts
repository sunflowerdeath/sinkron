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
    {
        test: /\.tsx$/,
        include: [src],
        use: [
            {
                loader: "builtin:swc-loader",
                options: {
                    jsc: {
                        parser: { syntax: "typescript", jsx: true },
                        transform: { react: { runtime: "automatic" } },
                    },
                },
            },
        ],
    },
    {
        test: /\.svg$/i,
        issuer: /\.(js|jsx|ts|tsx)$/,
        type: "asset/source",
    },
]

export default defineConfig({
    entry: {
        main: "./src/index.tsx",
    },
    output: {
        path: path.resolve(__dirname, "./build"),
        library: { type: "module" },
        filename: "[name].js",
        // module: true,
    },
    mode: isProduction ? "production" : "development",
    externals: ["react", "react-dom", "mobx", "mobx-react-lite", "oriente"],
    resolve: {
        extensions: [".js", ".jsx", ".ts", ".tsx"],
    },
    module: { rules },
    devtool: "cheap-module-source-map",
    optimization: {
        minimize: false,
    },
})
