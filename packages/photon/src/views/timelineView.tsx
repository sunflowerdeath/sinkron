import { BlobFileSource, Item } from "@sinkron/client"
import { format } from "date-fns"
import { LoroDoc } from "loro-crdt"
import { observer } from "mobx-react-lite"
import { useState, useRef, useEffect } from "react"
import { useLocation } from "wouter"

import { usePhotonStore } from "../store"
import { PhotoData, PhotoStatus } from "../store/photonStore"
import { TimelineSection } from "../store/timeline"

type TimelinePhotoProps = {
    item: Item<PhotoData>
    size: number
}

const TimelinePhoto = observer((props: TimelinePhotoProps) => {
    const { item, size } = props

    const [location, navigate] = useLocation()

    let data = item.data!
    const url = data.urls.local || data.urls.timelinePreview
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
                backgroundColor: "var(--color-background)",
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

type TimelineSectionViewProps = {
    columnWidth: number
    gap: number
    headerHeight: number
    section: TimelineSection
}

const timelineDateFormat = (date: Date) => format(date, "E, d MMM, y")

const TimelineSectionView = observer((props: TimelineSectionViewProps) => {
    const { section, columnWidth, gap, headerHeight } = props
    const photos = section.items.map((item) =>
        item.local === null ? null : (
            <TimelinePhoto key={item.id} item={item} size={columnWidth} />
        ),
    )
    return (
        <div
            style={{
                position: "absolute",
                top: section.position,
                left: 0,
                width: "100%",
            }}
        >
            <div
                style={{
                    height: headerHeight,
                    paddingLeft: gap,
                }}
            >
                {timelineDateFormat(section.date)}
            </div>
            <div
                style={{
                    display: "flex",
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap,
                    alignContent: "flex-start",
                    paddingLeft: gap,
                }}
            >
                {photos}
            </div>
        </div>
    )
})

const SUPPORTED_TYPES = ["image/png", "image/jpeg"]

const TimelineView = observer(() => {
    const store = usePhotonStore()!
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
            const contentType = file.type
            if (!SUPPORTED_TYPES.includes(contentType)) {
                console.log(`Unsupported content-type: ${contentType}`)
                continue
            }

            const doc = new LoroDoc()
            doc.getMap("root")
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
    useEffect(() => {
        const element = containerRef.current
        if (!element) return
        const observer = new ResizeObserver((entries) => {
            for (let entry of entries) {
                store.timeline.containerWidth = entry.contentRect.width
            }
        })
        observer.observe(element)
        return () => observer.disconnect()
    }, [])

    const lastSection = store.timeline.sections.at(-1)
    const height =
        lastSection !== undefined
            ? lastSection.position + lastSection.height
            : 0

    const sections = store.timeline.sections.map((section) => (
        <TimelineSectionView
            key={section.key}
            section={section}
            columnWidth={store.timeline.columnWidth}
            gap={store.timeline.options.columnGap}
            headerHeight={store.timeline.options.sectionHeaderHeight}
        />
    ))

    return (
        <div
            ref={containerRef}
            style={{
                background: isDragging
                    ? "var(--color-background)"
                    : "transparent",
                width: "100%",
                boxSizing: "border-box",
                minHeight: "100%",
                position: "relative",
                padding: 20,
                height,
            }}
            onDragEnter={onDragEnter}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
        >
            {sections}
        </div>
    )
})

export { TimelineView }
