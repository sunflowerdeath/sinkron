import { SinkronCollection, Item } from "@sinkron/client"
import { startOfDay, compareDesc } from "date-fns"
import { makeObservable, observable, computed } from "mobx"
import { createTransformer, ITransformer } from "mobx-utils"

import { PhotoData } from "./photonStore"

export type TimelineSection = {
    key: string
    date: Date
    items: Item<PhotoData>[]
    position: number
    height: number
}

export type TimelineOptions = {
    sectionHeaderHeight: number
    columnGap: number
    minColumnWidth: number
    minColumns: number
    maxColumns: number
}

type In = Map<string, Item<PhotoData>>
type Out = TimelineSection[]

const dateKey = (date: Date) =>
    date.getFullYear().toString() +
    String(date.getMonth() + 1).padStart(2, "0") +
    String(date.getDate() + 1).padStart(2, "0")

class Timeline {
    options: TimelineOptions
    col: SinkronCollection<PhotoData>
    transformer: ITransformer<In, Out>

    constructor(col: SinkronCollection<PhotoData>, options: TimelineOptions) {
        this.col = col
        this.options = options
        this.transformer = createTransformer((items: In) => {
            const sectionsMap = new Map<string, TimelineSection>()
            for (const item of items.values()) {
                if (item.local === undefined || item.data === undefined) {
                    continue // Skip deleted
                }
                let date = item.data.createdAt || new Date() // TODO what then?
                let key = dateKey(date)
                const section = sectionsMap.get(key)
                if (section !== undefined) {
                    section.items.push(item)
                } else {
                    sectionsMap.set(key, {
                        key,
                        date: startOfDay(date),
                        items: [item],
                        height: 0,
                        position: 0,
                    })
                }
            }

            const sectionsList = [...sectionsMap.values()]
            sectionsList.sort((a, b) => compareDesc(a.date, b.date))
            let currentPos = 0
            for (const section of sectionsList) {
                let rows = Math.ceil(section.items.length / this.columns)
                let height =
                    this.options.sectionHeaderHeight +
                    rows * (this.columnWidth + this.options.columnGap)
                section.position = currentPos
                section.height = height
                currentPos += height
            }
            return sectionsList
        })
        makeObservable(this, {
            containerWidth: observable,
            columns: computed,
            columnWidth: computed,
            sections: computed,
        })
    }

    containerWidth: number = 1000

    get columns() {
        const { columnGap, minColumns, maxColumns, minColumnWidth } =
            this.options
        const columns = Math.ceil(
            (this.containerWidth + columnGap) / (minColumnWidth + columnGap),
        )
        return Math.max(Math.min(columns, maxColumns), minColumns)
    }

    get columnWidth() {
        return (
            (this.containerWidth -
                (this.columns - 1) * this.options.columnGap) /
            this.columns
        )
    }

    get sections() {
        return this.transformer(this.col.items)
    }
}

export { Timeline }
