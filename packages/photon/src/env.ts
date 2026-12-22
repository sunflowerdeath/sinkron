const domain = "skripton.app"

type AppUrls = { front: string; api: string }
type SinkronUrls = { ws: string; api: string }
type Urls = { app: AppUrls; sinkron: SinkronUrls }

const devUrls: Urls = {
    app: {
        front: location.origin,
        api: `http://${window.location.hostname}:80`,
    },
    sinkron: {
        ws: `ws://${window.location.hostname}:3333/sync`,
        api: `http://${window.location.hostname}:3333`,
    },
}

// Url of the host machine when accessing inside the tauri app
const tauriHost = "10.0.2.2"

const tauriUrls: Urls = {
    app: {
        front: location.origin,
        api: `http://${tauriHost}:80`,
    },
    sinkron: {
        ws: `ws://${tauriHost}:3333/sync`,
        api: `http://${tauriHost}:3333`,
    },
}

const prodUrls: Urls = {
    app: {
        front: `https://${domain}`,
        api: `https://api.${domain}`,
    },
    sinkron: {
        ws: `wss://sinkron.${domain}/sync`,
        api: `https://sinkron.${domain}`,
    },
}

const isProductionEnv = process.env.NODE_ENV === "production"
const isTauri = window.location.hostname === "tauri.localhost"
const urls = isProductionEnv ? prodUrls : isTauri ? tauriUrls : devUrls

const env = {
    isProductionEnv,
    isTauri,
    urls,
}

export { env }

