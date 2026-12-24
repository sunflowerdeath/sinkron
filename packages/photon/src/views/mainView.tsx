import { Button, LinkButton } from "@sinkron/ui"
import { observer } from "mobx-react-lite"
import { Switch, Route, Redirect, useLocation } from "wouter"

import { usePhotonStore } from "../store"
import { AlbumsView } from "./albumsView"
import { PhotoView } from "./photoView"
import { TimelineView } from "./timelineView"

const MainView = observer(() => {
    const [location, _navigate] = useLocation()
    const store = usePhotonStore()!
    const background = window.history.state?.background

    const sidebar = (
        <div
            style={{
                width: 240,
                flexShrink: 0,
                background: "var(--color-background)",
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
            <Switch location={background || location}>
                <Route path="/" children={() => <TimelineView />} />
                <Route path="/albums" children={() => <AlbumsView />} />
                <Route path="/photo/:id" />
                <Redirect to="/" />
            </Switch>
        </div>
    )
    return (
        <>
            <div style={{ display: "flex", height: "100vh", width: "100%" }}>
                {sidebar}
                {content}
            </div>
            <Route path="/photo/:id">
                {(params) => (
                    <div
                        style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            bottom: 0,
                            right: 0,
                            background: "black",
                        }}
                    >
                        <PhotoView id={params.id} />
                    </div>
                )}
            </Route>
        </>
    )
})

export { MainView }
