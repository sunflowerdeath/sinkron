import { SinkronClient, SinkronCollection, ItemFile } from "@sinkron/client"
import { LoroDoc, LoroMap } from "loro-crdt"
import { makeObservable, autorun, toJS } from "mobx"
import { pino, Logger } from "pino"

import { Api } from "../api"
import { User } from "../entities"
import { env } from "../env"
import { autoRetry } from "../utils/autoRetry"
import { InitStore, USER_KEY } from "./initStore"

export type PhotonStoreProps = {
    initStore: InitStore
    user: User
}

// Data generated on the server after upload
type GeneratedData = {
    format: string
    height: number
    width: number
    original: string // Uuid
    timelinePreview: string // Uuid
    fullscreenPreview: string // Uuid
}

export enum PhotoStatus {
    NotUploaded,
    Uploaded,
    Error,
}

export type PhotoFormat = "png" | "jpeg"

export type PhotoData = {
    status: PhotoStatus
    size: number | undefined
    urls: {
        local: string | undefined
        original: string | undefined
        timelinePreview: string | undefined
        fullscreenPreview: string | undefined
    }
    generated: GeneratedData | undefined
}

const photoUrl = (id: string, format: PhotoFormat) =>
    env.urls.sinkronApi + `/files/${id}.${format}`

const extractPhotoData = (doc: LoroDoc, files: Map<string, ItemFile>) => {
    let data: PhotoData = {
        status: PhotoStatus.NotUploaded,
        size: undefined,
        urls: {
            local: undefined,
            original: undefined,
            timelinePreview: undefined,
            fullscreenPreview: undefined,
        },
        generated: undefined,
    }

    const value = doc.getMap("root").get("generated")
    if (value instanceof LoroMap) {
        const generated = value.toJSON() as GeneratedData
        data.generated = generated
        data.urls.original = photoUrl(generated.original, "jpeg") // TODO format
        data.urls.timelinePreview = photoUrl(generated.timelinePreview, "jpeg")
        data.urls.fullscreenPreview = photoUrl(
            generated.fullscreenPreview,
            "jpeg",
        )
    }

    // Set status & local url (if present) based on the first file
    let firstFile = files.values().next().value
    if (firstFile) {
        data.size = firstFile.props.size
        if (firstFile.source !== null) {
            data.urls.local = firstFile.source.url()
        }
        if (firstFile.status.kind === "created") {
            data.status = PhotoStatus.Uploaded
            // Set original url manually to first file, when file is uploaded
            // but server-data is not yet generated
            if (data.urls.original === undefined) {
                data.urls.original = photoUrl(firstFile.props.id, "jpeg")
                // TODO detect format from file content type?
            }
        } else if (firstFile.status.kind === "failed") {
            data.status = PhotoStatus.Error
        }
    }

    return data
}

class PhotonStore {
    initStore: InitStore
    user: User
    api: Api
    logger: Logger<string>
    client: SinkronClient
    collection: SinkronCollection<PhotoData>
    isUserFetched = false
    stopFetchUser?: () => void

    constructor(props: PhotonStoreProps) {
        const { user, initStore } = props
        this.initStore = initStore
        this.api = initStore.api
        this.user = user

        this.logger = pino({ level: "debug" })

        this.client = new SinkronClient({
            wsUrl: env.urls.sinkronWs,
            apiUrl: env.urls.sinkronApi,
            authToken: initStore.authToken!,
        })
        const col = `users/${this.user.id}`
        this.collection = this.client.collection({
            col,
            extractData: extractPhotoData,
        })

        makeObservable(this, {
            user: true,
        })

        autorun(() => {
            const json = JSON.stringify(toJS(this.user))
            localStorage.setItem(USER_KEY, json)
        })
    }

    async fetchUser() {
        this.stopFetchUser?.()
        this.stopFetchUser = autoRetry(async (retry) => {
            this.logger.debug("Fetching user...")

            const fetchUserRes = await this.api.fetch<User>({
                method: "GET",
                url: "/api/profile",
            })
            if (!fetchUserRes.isOk) {
                this.logger.error(
                    { error: fetchUserRes.error },
                    "Couldn't fetch user",
                )
                retry()
                return
            }
            this.updateUser(fetchUserRes.value)
            this.isUserFetched = true
            this.logger.info("Fetch user success")
        })
    }

    updateUser(user: User) {
        this.user = user
    }

    logout() {
        this.initStore.logout()
    }

    dispose() {
        this.stopFetchUser?.()
        this.stopFetchUser = undefined
    }
}

export { PhotonStore }
