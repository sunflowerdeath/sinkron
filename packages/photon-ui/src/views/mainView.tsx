import arrowBackSvg from "@material-design-icons/svg/outlined/arrow_back.svg"
import closeSvg from "@material-design-icons/svg/outlined/close.svg"
import { format } from "date-fns"
import { observer } from "mobx-react-lite"
import { useState } from "react"
import { CollectionStatus } from "sinkron-client"
import { Switch, Route, Redirect, useLocation } from "wouter"

import { AppStore, PhotoStatus } from "../store"
import { Button, LinkButton, Icon, Row, Col } from "../ui"
import { AlbumsView } from "./albumsView"
import { PhotosView } from "./photosView"

const photoStatusMap: Record<PhotoStatus, string> = {
    [PhotoStatus.NotUploaded]: "Not uploaded",
    [PhotoStatus.Uploaded]: "Uploaded to server",
    [PhotoStatus.Error]: "Upload error",
}

type PhotoViewProps = {
    store: AppStore
    id: string
}

const PhotoView = observer((props: PhotoViewProps) => {
    const { store, id } = props

    const [showSidebar, setShowSidebar] = useState(false)

    const [location, navigate] = useLocation()
    const backgroundLocation = window.history.state?.background
    const back = () => {
        // If opened over a background page, go back in history,
        // otherwise fallback to home
        if (backgroundLocation) {
            window.history.back()
        } else {
            navigate("/")
        }
    }

    const item = store.collection.items.get(id)

    // Item is deleted
    if (item && item.local === null) {
        return <Redirect to="/" />
    }

    if (item && !item.data) {
        return <Redirect to="/" />
    }

    let content, actions, sidebar
    if (item && item.data) {
        let { original, fullscreenPreview, localSourceUrl } = item.data
        let url = fullscreenPreview
            ? fullscreenPreview.url
            : original
              ? original.url
              : localSourceUrl
        content = (
            <img
                src={url}
                style={{
                    display: "block",
                    objectFit: "contain",
                    width: "100%",
                    height: "100%",
                }}
            />
        )

        actions = (
            <>
                <Button kind="transparent">Download</Button>
                <Button kind="transparent" onClick={() => setShowSidebar(true)}>
                    Info
                </Button>
                <Button kind="transparent">Trash</Button>
            </>
        )

        const createdDate = item.createdAt || item.localUpdatedAt
        const createdStr =
            createdDate && format(createdDate, "d MMM Y 'at' H:mm:ss")

        sidebar = showSidebar && (
            <div
                style={{
                    width: 320,
                    // background: "#666",
                    borderLeft: "2px solid #666",
                    flexShrink: 0,
                }}
            >
                <Row align="center">
                    <div style={{ flexGrow: 1, padding: "0 10px" }}>Info</div>
                    <Button
                        kind="transparent"
                        onClick={() => setShowSidebar(false)}
                    >
                        <Icon svg={closeSvg} />
                    </Button>
                </Row>
                <Col gap={10} style={{ padding: "0 10px" }}>
                    <div>
                        Created at:
                        <br />
                        {createdStr}
                    </div>
                    <div>
                        Status:
                        <br />
                        {photoStatusMap[item.data.status]}
                    </div>
                </Col>
            </div>
        )
    } else {
        if (store.collection.status === CollectionStatus.SyncCompleted) {
            content = "Photo not found"
        } else {
            content = "Loading..."
        }
    }

    const topbar = (
        <Row style={{ height: 60, flexShrink: 0 }}>
            <Button kind="transparent" onClick={back}>
                <Icon svg={arrowBackSvg} />
            </Button>
            <div style={{ flexGrow: 1 }} />
            {actions}
        </Row>
    )

    return (
        <div style={{ display: "flex", height: "100%" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
                {topbar}
                <div style={{ flexGrow: 1, minHeight: 0 }}>{content}</div>
            </div>
            {sidebar}
        </div>
    )
})

type MainViewProps = {
    store: AppStore
}

const MainView = observer((props: MainViewProps) => {
    const [location, navigate] = useLocation()
    const { store } = props

    const background = window.history.state?.background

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
            <Switch location={background || location}>
                <Route path="/" children={() => <PhotosView store={store} />} />
                <Route path="/albums" children={() => <AlbumsView />} />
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
            {background && (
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
                            <PhotoView store={store} id={params.id} />
                        </div>
                    )}
                </Route>
            )}
        </>
    )
})

export { MainView }
