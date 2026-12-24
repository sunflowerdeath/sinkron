import { SinkronCollection, Item } from "@sinkron/client"
import { startOfDay } from "date-fns"
import { makeObservable, observable, computed } from "mobx"
import { createTransformer, ITransformer } from "mobx-utils"

import { PhotoData } from "./photonStore"

export type TimelineSection = {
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
type Out = Map<string, TimelineSection>

const dateKey = (date: Date) =>
    date.getFullYear().toString() +
    date.getMonth().toString() +
    date.getDay().toString()

class Timeline {
    options: TimelineOptions
    col: SinkronCollection<PhotoData>
    transformer: ITransformer<In, Out>

    constructor(col: SinkronCollection<PhotoData>, options: TimelineOptions) {
        this.col = col
        this.options = options
        this.transformer = createTransformer((items: In) => {
            const sections = new Map<string, TimelineSection>()
            for (const item of items.values()) {
                if (item.local === undefined) continue // Skip deleted
                let date = item.createdAt || item.localUpdatedAt || new Date()
                let key = dateKey(date)
                const section = sections.get(key)
                if (section != undefined) {
                    section.items.push(item)
                } else {
                    sections.set(key, {
                        date: startOfDay(date),
                        items: [item],
                        height: 0,
                        position: 0,
                    })
                }
            }
            let currentPos = 0
            for (const section of sections.values()) {
                let rows = Math.ceil(section.items.length / this.columns)
                let height =
                    this.options.sectionHeaderHeight + rows * this.columnWidth
                section.position = currentPos
                section.height = height
                currentPos += height
            }
            return sections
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
