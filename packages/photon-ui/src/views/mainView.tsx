import { observer } from "mobx-react-lite"
import { Switch, Route, Redirect } from "wouter"

import { AppStore } from "../store"
import { Button, LinkButton } from "../ui"
import { AlbumsView } from "./albumsView"
import { PhotosView } from "./photosView"

type MainViewProps = {
    store: AppStore
}

const MainView = observer((props: MainViewProps) => {
    const { store } = props

    const sidebar = (
        <div
            style={{
                width: 240,
                flexShrink: 0,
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
            }}
        >
            <Switch>
                <Route path="/" children={() => <PhotosView store={store} />} />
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

export { MainView }
