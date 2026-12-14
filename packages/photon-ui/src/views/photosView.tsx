import { LoroDoc } from "loro-crdt"
import { observer } from "mobx-react-lite"
import { useState, useRef, useEffect, useMemo } from "react"
import { BlobFileSource, Item, ItemState, ItemFile } from "sinkron-client"
import { useLocation } from "wouter"

import { AppStore, PhotoExtractedData, PhotoStatus } from "../store"

const SUPPORTED_TYPES = ["image/png", "image/jpeg"]

type PhotoProps = {
    col: string
    item: Item<PhotoExtractedData>
    size: number
    onDelete: () => void
}

const Photo = observer((props: PhotoProps) => {
    const { col, item, size, onDelete } = props

    const [location, navigate] = useLocation()

    let data = item.data!
    console.log("DATA", data)
    const url = data.timelinePreview?.url || data.localSourceUrl
    let color = "#666"
    if (data.status === PhotoStatus.Uploaded) {
        color = "green"
    } else if (data.status === PhotoStatus.Error) {
        color = "red"
    }

    const status = (
        <div
            style={{
                width: 15,
                height: 15,
                borderRadius: "50%",
                background: color,
                position: "absolute",
                top: 10,
                left: 10,
            }}
        />
    )
    return (
        <div
            style={{
                backgroundColor: "#111",
                backgroundImage: url ? `url(${url})` : undefined,
                backgroundSize: "contain",
                backgroundRepeat: "no-repeat",
                backgroundPosition: "center",
                width: size,
                height: size,
                position: "relative",
            }}
            onClick={() =>
                navigate(`/photo/${item.id}`, {
                    state: { background: location },
                })
            }
        >
            {status}
        </div>
    )
})

const calcColumnWidth = (containerWidth: number) => {
    const gap = 20
    const minWidth = 200
    const minColumns = 2
    const maxColumns = 6
    let columns = Math.ceil((containerWidth + gap) / (minWidth + gap))
    columns = Math.max(Math.min(columns, maxColumns), minColumns)
    return (containerWidth - (columns - 1) * gap) / columns
}

type PhotosViewProps = {
    store: AppStore
}

const PhotosView = observer((props: PhotosViewProps) => {
    const { store } = props
    const [isDragging, setIsDragging] = useState(false)

    const onDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
        console.log("ENTER")
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(true)
    }
    const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.stopPropagation()
    }
    const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(false)
    }
    const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(false)
        const files = e.dataTransfer.files
        for (const file of files) {
            console.log(file)

            const contentType = file.type

            if (!SUPPORTED_TYPES.includes(contentType)) {
                console.log(`Unsupported content-type: ${contentType}`)
                continue
            }

            const doc = new LoroDoc()
            // const fileId = uuidv4() ??
            // doc.getText("original", fileId)
            store.collection.create(doc, {
                files: [
                    {
                        // id,
                        contentType,
                        size: file.size,
                        source: new BlobFileSource(file),
                    },
                ],
            })
        }
    }

    const containerRef = useRef(null)
    const [width, setWidth] = useState(0)
    useEffect(() => {
        const element = containerRef.current
        if (!element) return
        const observer = new ResizeObserver((entries) => {
            for (let entry of entries) {
                setWidth(calcColumnWidth(entry.contentRect.width))
            }
        })
        observer.observe(element)
        return () => observer.disconnect()
    }, [])

    console.log("RERENDER", width)

    const photos =
        width > 0 &&
        Array.from(store.collection.items.values()).map((item) => {
            return item.local === null ? null : (
                <Photo
                    col={store.collection.col}
                    key={item.id}
                    item={item}
                    size={width}
                    onDelete={() => store.collection.delete(item.id)}
                />
            )
        })

    return (
        <div
            ref={containerRef}
            style={{
                background: isDragging ? "#333" : "transparent",
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 20,
                width: "100%",
                boxSizing: "border-box",
                padding: 20,
                alignContent: "flex-start",
                minHeight: "100%",
            }}
            onDragEnter={onDragEnter}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
        >
            {photos}
        </div>
    )
})

export { PhotosView }
