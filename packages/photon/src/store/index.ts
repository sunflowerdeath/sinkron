import { createContext, useContext } from "react"

import { PhotonStore } from "./photonStore"
import { RootStore } from "./rootStore"

const PhotonStoreContext = createContext<PhotonStore | null>(null)
const usePhotonStore = () => {
    const store = useContext(PhotonStoreContext)
    if (store === null) throw new Error("Store not provided")
    return store
}

export { RootStore, PhotonStore, PhotonStoreContext, usePhotonStore }
