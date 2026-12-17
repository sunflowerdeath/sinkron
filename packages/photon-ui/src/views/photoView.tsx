import arrowBackSvg from "@material-design-icons/svg/outlined/arrow_back.svg"
import closeSvg from "@material-design-icons/svg/outlined/close.svg"
import { format } from "date-fns"
import { observer } from "mobx-react-lite"
import { useLocalObservable } from "mobx-react-lite"
import { useState, useEffect } from "react"
import { CollectionStatus } from "sinkron-client"
import { Redirect, useLocation } from "wouter"

import { usePhotonStore } from "../store"
import { PhotoStatus } from "../store/photonStore"
import { Button, Icon, Row, Col } from "../ui"
import { downloadFromUrl } from "../utils/downloadFromUrl"

const photoStatusMap: Record<PhotoStatus, string> = {
    [PhotoStatus.NotUploaded]: "Not uploaded",
    [PhotoStatus.Uploaded]: "Uploaded to server",
    [PhotoStatus.Error]: "Upload error",
}

type PhotoImageProps = {
    url: string
}

enum PhotoLoadState {
    Loading,
    Loaded,
    Error,
}

const PhotoImage = observer((props: PhotoImageProps) => {
    const { url } = props

    const local = useLocalObservable(() => ({
        state: PhotoLoadState.Loading,
        fadeIn: false,
    }))

    useEffect(() => {
        // If image takes more than 50ms to load, then show it with fadeIn
        setTimeout(() => {
            if (local.state === PhotoLoadState.Loading) local.fadeIn = true
        }, 50)
        const image = new Image()
        image.src = url
        image
            .decode()
            .then(() => {
                local.state = PhotoLoadState.Loaded
            })
            .catch((err) => {
                console.error("Failed to load image:", err)
                local.state = PhotoLoadState.Error
            })
    }, [])

    return local.state === PhotoLoadState.Loading ? (
        "Loading image"
    ) : local.state === PhotoLoadState.Error ? (
        "Couldn't load image"
    ) : (
        <img
            className={local.fadeIn ? "fadeIn" : undefined}
            src={url}
            style={{
                display: "block",
                objectFit: "contain",
                width: "100%",
                height: "100%",
            }}
        />
    )
})

type PhotoViewProps = {
    id: string
}

const formatSizeInMb = (sizeInBytes: number, decimals = 1) => {
    const mbs = sizeInBytes / (1024 * 1024)
    return `${mbs.toFixed(decimals)} MB`
}

const PhotoView = observer((props: PhotoViewProps) => {
    const { id } = props

    const store = usePhotonStore()!
    const [showSidebar, setShowSidebar] = useState(false)

    const [_location, navigate] = useLocation()
    const backgroundLocation = window.history.state?.background
    const goBack = () => {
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
    if (item && item.data === undefined) {
        return <Redirect to="/" />
    }

    let content, actions, sidebar
    if (item && item.data) {
        let { urls, generated, size } = item.data
        let { original, fullscreenPreview, local } = urls
        let url = local || fullscreenPreview || original
        content = <PhotoImage url={url!} />
        actions = (
            <>
                {original && (
                    <Button
                        kind="transparent"
                        onClick={() => {
                            downloadFromUrl(original)
                        }}
                    >
                        Download
                    </Button>
                )}
                <Button kind="transparent" onClick={() => setShowSidebar(true)}>
                    Info
                </Button>
                <Button kind="transparent">Trash</Button>
            </>
        )

        const createdDate = item.createdAt || item.localUpdatedAt
        const createdStr =
            createdDate && format(createdDate, "d MMM y 'at' H:mm:ss")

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
                    {generated && (
                        <div>
                            Image:
                            <br />
                            {generated.width} &times; {generated.height}
                            {size && <> &bull; {formatSizeInMb(size)}</>}
                        </div>
                    )}
                </Col>
            </div>
        )
    } else {
        if (store.collection.status === CollectionStatus.SyncCompleted) {
            content = "Photo not found"
        } else {
            content = (
                <div className="fadeIn">
                    Waiting for collection synchronization...
                </div>
            )
        }
    }

    const topbar = (
        <Row style={{ height: 60, flexShrink: 0 }}>
            <Button kind="transparent" onClick={goBack}>
                <Icon svg={arrowBackSvg} />
            </Button>
            <div style={{ flexGrow: 1 }} />
            {actions}
        </Row>
    )

    return (
        <div style={{ display: "flex", height: "100%" }}>
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    flexGrow: 1,
                }}
            >
                {topbar}
                <div
                    style={{
                        flexGrow: 1,
                        minHeight: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    {content}
                </div>
            </div>
            {sidebar}
        </div>
    )
})

export { PhotoView }
