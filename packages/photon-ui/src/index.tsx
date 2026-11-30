import { range } from "lodash-es"
import { observer } from "mobx-react-lite"
import { OrienteProvider } from "oriente"
import React from "react"
import { useMemo } from "react"
import { createRoot } from "react-dom/client"
import { useTitle } from "react-use"
import { Router, Switch, Route, Redirect, useLocation } from "wouter"

import { AuthStore, AppStore } from "./store"
import { Button, LinkButton } from "./ui"
import { LoginView } from "./views/loginView"

const PhotosView = () => {
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                maxWidth: 800,
            }}
        >
            Photos
            {range(1, 50).map((i) => (
                <div
                    style={{
                        background: "#333",
                        width: 100,
                        height: 100,
                        flexShrink: 0,
                    }}
                />
            ))}
        </div>
    )
}

const AlbumsView = () => {
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                maxWidth: 800,
            }}
        >
            Albums
        </div>
    )
}

type PhotonViewProps = {
    store: AppStore
}

const PhotonView = observer((props: PhotonViewProps) => {
    const { store } = props

    const sidebar = (
        <div
            style={{
                width: 240,
                background: "#333",
                display: "flex",
                flexDirection: "column",
            }}
        >
            <LinkButton
                kind="transparent"
                to="/"
                style={{ justifyContent: "flex-start" }}
            >
                Photos
            </LinkButton>
            <LinkButton
                kind="transparent"
                to="/albums"
                style={{ justifyContent: "flex-start" }}
            >
                Albums
            </LinkButton>
            <div style={{ flexGrow: 1 }} />
            <Button
                kind="transparent"
                onClick={() => store.logout()}
                style={{ justifyContent: "flex-start" }}
            >
                Logout
            </Button>
        </div>
    )

    const content = (
        <div
            style={{
                height: "100dvh",
                overflow: "scroll",
                flexGrow: 1,
                display: "flex",
                justifyContent: "center",
            }}
        >
            <Switch>
                <Route path="/" children={() => <PhotosView />} />
                <Route path="/albums" children={() => <AlbumsView />} />
                <Redirect to="/" />
            </Switch>
        </div>
    )
    return (
        <div style={{ display: "flex", height: "100vh", width: "100%" }}>
            {sidebar}
            {content}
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
