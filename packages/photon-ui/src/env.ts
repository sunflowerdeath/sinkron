const domain = "photon.app"

type Urls = {
    front: string
    sinkronWs: string
    sinkronApi: string
    photonApi: string
}

const devUrls: Urls = {
    front: location.origin,
    sinkronWs: `ws://${window.location.hostname}:3333/sync`,
    sinkronApi: `http://${window.location.hostname}:3333/api`,
    photonApi: `http://${window.location.hostname}:80`,
}

// Url of the host machine when accessing inside the tauri app
const tauriHost = "10.0.2.2"

const tauriUrls: Urls = {
    front: location.origin,
    sinkronWs: `ws://${tauriHost}:3333/sync`,
    sinkronApi: `http://${tauriHost}:3333/api`,
    photonApi: `http://${tauriHost}:80`,
}

const prodUrls: Urls = {
    front: `https://${domain}`,
    sinkronWs: `wss://sinkron.${domain}/sync`,
    sinkronApi: `https://sinkron.${domain}/api`,
    photonApi: `https://api.${domain}`,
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
