import { observer } from "mobx-react-lite"
import { OrienteProvider } from "oriente"
import React from "react"
import { useMemo } from "react"
import { createRoot } from "react-dom/client"
import { useTitle } from "react-use"
import { Router, Switch, Route, Redirect, useLocation } from "wouter"

import { AuthStore, AppStore } from "./store"
import { Button } from "./ui"
import { LoginView } from "./views/loginView"

type PhotonViewProps = {
    store: AppStore
}

const PhotonView = observer((props: PhotonViewProps) => {
    const { store } = props
    return (
        <div>
            Photon App
            <Button onClick={() => store.logout()}>Logout</Button>
        </div>
    )
})

const Root = observer(() => {
    const [location, navigate] = useLocation()

    useTitle("Photon")

    const store = useMemo(() => {
        const store = new AuthStore({})
        // @ts-expect-error expose store globally for debugging
        window.store = store
        return store
    }, [])

    return (
        <OrienteProvider>
            <Router>
                {store.appStore ? (
                    <PhotonView store={store.appStore} />
                ) : (
                    <Switch>
                        <Route
                            path="/"
                            children={() => <LoginView store={store} />}
                        />
                        <Redirect to="/" />
                    </Switch>
                )}
            </Router>
        </OrienteProvider>
    )
})

const root = createRoot(document.getElementById("root")!)
root.render(<Root />)
