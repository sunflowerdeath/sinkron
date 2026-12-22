import { createContext, useContext } from "react"

import { RootStore } from "./rootStore"
import { SkriptonStore } from "./skriptonStore"

const RootStoreContext = createContext<RootStore | null>(null)
const useRootStore = () => {
    const store = useContext(RootStoreContext)
    if (store === null) throw new Error("Store not provided")
    return store
}

const SkriptonStoreContext = createContext<SkriptonStore | null>(null)
const useSkriptonStore = () => {
    const store = useContext(SkriptonStoreContext)
    if (store === null) throw new Error("Store not provided")
    return store
}

export {
    RootStore,
    RootStoreContext,
    useRootStore,
    SkriptonStore,
    SkriptonStoreContext,
    useSkriptonStore,
}
