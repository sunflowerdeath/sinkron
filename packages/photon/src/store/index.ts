import { createContext, useContext } from "react"

import { InitStore } from "./initStore"
import { PhotonStore } from "./photonStore"

const InitStoreContext = createContext<InitStore | null>(null)
const useInitStore = () => {
    const store = useContext(InitStoreContext)
    if (store === null) throw new Error("Store not provided")
    return store
}

const PhotonStoreContext = createContext<PhotonStore | null>(null)
const usePhotonStore = () => {
    const store = useContext(PhotonStoreContext)
    if (store === null) throw new Error("Store not provided")
    return store
}

export {
    InitStore,
    InitStoreContext,
    useInitStore,
    PhotonStore,
    PhotonStoreContext,
    usePhotonStore
}
