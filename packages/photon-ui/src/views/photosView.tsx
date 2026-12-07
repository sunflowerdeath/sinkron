import { LoroDoc } from "loro-crdt"
import { observer } from "mobx-react-lite"
import { useState, useRef, useEffect, useMemo } from "react"
import { BlobFileSource, Item, ItemState, ItemFile } from "sinkron-client"

import { env } from "../env"
import { AppStore } from "../store"

const SUPPORTED_TYPES = ["image/png", "image/jpeg"]

type PhotoProps = {
    col: string
    item: Item<void>
    size: number
    onDelete: () => void
}

const Photo = observer((props: PhotoProps) => {
    const { col, item, size, onDelete } = props

    const file = item.local!.files.values().next().value!

    const url = useMemo(() => {
        if (file.source) {
            return URL.createObjectURL(file.source.file)
        } else {
            return (
                env.urls.sinkronApi +
                `/files/get_file?col_id=${col}&file_id=${file.props.id}`
            )
        }
    }, [file])

    let color = "#666"
    if (file.status.kind === "created") {
        color = "green"
    } else if (file.status.kind === "failed") {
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
            onClick={onDelete}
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
            store.collection.create(doc, {
                files: [
                    {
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
