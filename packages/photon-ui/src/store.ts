import Cookies from "js-cookie"
import { makeObservable, autorun, toJS } from "mobx"
import { pino, Logger } from "pino"
import { SinkronClient, SinkronCollection } from "sinkron-client"

import { Api } from "./api"
import { User, Otp } from "./entities"
import { env } from "./env"
import { autoRetry } from "./utils/autoRetry"

type VerifyOtpResponse = {
    user: User
    token: string
}

type AuthStoreProps = {}

// Local storage key names
const AUTH_TOKEN_KEY = "photon_auth_token"
const USER_KEY = "photon_user"

const AUTH_COOKIE = "sinkron-auth-token"

class AuthStore {
    authToken?: string
    appStore?: AppStore
    api: Api

    constructor(props: AuthStoreProps) {
        this.authToken = localStorage.getItem(AUTH_TOKEN_KEY) || undefined

        this.api = new Api({
            baseUrl: env.urls.photonApi,
            getToken: () => this.authToken,
            onAuthFailed: () => {
                console.log("Auth failed, logout")
                this.logout()
            },
        })

        if (this.authToken !== undefined) {
            const user = localStorage.getItem(USER_KEY)
            if (user !== null) {
                this.appStore = new AppStore({
                    authStore: this,
                    user: JSON.parse(user),
                    // deepLink: this.deepLink
                })
                this.appStore.fetchUser()
            }
        }

        makeObservable(this, {
            appStore: true,
            authToken: true,
        })

        autorun(() => {
            if (this.authToken !== undefined) {
                Cookies.set(AUTH_COOKIE, this.authToken)
            } else {
                Cookies.remove(AUTH_COOKIE)
            }
        })
    }

    async issueOtp(email: string) {
        return await this.api.fetch<Otp>({
            method: "POST",
            url: "/api/auth/issue_otp",
            body: { email },
        })
    }

    async verifyOtp(id: string, password: string) {
        const res = await this.api.fetch<VerifyOtpResponse>({
            method: "POST",
            url: "/api/auth/verify_otp",
            body: { id, password, client_string: "TEST" },
        })
        if (!res.isOk) return res
        const { user, token } = res.value
        localStorage.setItem(AUTH_TOKEN_KEY, token)
        localStorage.setItem(USER_KEY, JSON.stringify(user))
        this.authToken = token
        this.appStore = new AppStore({
            authStore: this,
            user,
            // deepLink: this.deepLink
        })
        console.log(`Logged in as "${user.email}"`)
    }

    logout() {
        console.log("Logout")
        localStorage.removeItem(AUTH_TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
        this.authToken = undefined
        this.appStore?.dispose()
        this.appStore = undefined
        history.pushState({}, "", "/")
    }
}

type AppStoreProps = {
    authStore: AuthStore
    user: User
}

export enum PhotoStatus {
    NotUploaded,
    Uploaded,
    Error,
}

export type PhotoExtractedData = {
    status: PhotoStatus
    localSourceUrl: string | undefined
    original: { id: string; url: string } | undefined
    timelinePreview: { id: string; url: string } | undefined
    fullscreenPreview: { id: string; url: string } | undefined
}

// Store that handles main application state
class AppStore {
    authStore: AuthStore
    user: User
    api: Api
    logger: Logger<string>

    client: SinkronClient
    collection: SinkronCollection<PhotoExtractedData>

    userIsFetched = false
    stopFetchUser?: () => void

    constructor(props: AppStoreProps) {
        const { user, authStore } = props
        this.authStore = authStore
        this.api = authStore.api
        this.user = user

        this.logger = pino({ level: "debug" })

        this.client = new SinkronClient({
            wsUrl: env.urls.sinkronWs,
            apiUrl: env.urls.sinkronApi,
            authToken: authStore.authToken!,
        })
        const col = `users/${this.user.id}`
        this.collection = this.client.collection({
            col,
            extractData: (doc, files) => {
                let res: PhotoExtractedData = {
                    status: PhotoStatus.NotUploaded,
                    localSourceUrl: undefined,
                    original: undefined,
                    timelinePreview: undefined,
                    fullscreenPreview: undefined,
                }

                let url = (id: string) =>
                    env.urls.sinkronApi +
                    `/files/get_file?colId=${col}&fileId=${id}`

                let json = doc.toJSON()

                if ("original" in json) {
                    res.original = {
                        id: json.original,
                        url: url(json.original),
                    }
                }
                if ("timeline_preview" in json) {
                    res.timelinePreview = {
                        id: json["timeline_preview"],
                        url: url(json["timeline_preview"]),
                    }
                }
                if ("fullscreen_preview" in json) {
                    res.fullscreenPreview = {
                        id: json["fullscreen_preview"],
                        url: url(json["fullscreen_preview"]),
                    }
                }

                let originalFile = res.original?.id
                    ? files.get(res.original?.id)
                    : files.values().next().value

                if (originalFile) {
                    if (originalFile.source !== null) {
                        res.localSourceUrl = URL.createObjectURL(
                            originalFile.source.file,
                        )
                    }
                    if (originalFile.status.kind === "created") {
                        res.status = PhotoStatus.Uploaded
                    } else if (originalFile.status.kind === "failed") {
                        res.status = PhotoStatus.Error
                    }
                }

                console.log("EXTRACT", res)
                return res
            },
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
            this.userIsFetched = true
            this.logger.info("Fetch user success")
        })
    }

    updateUser(user: User) {
        this.user = user
    }

    logout() {
        this.authStore.logout()
    }

    dispose() {
        this.stopFetchUser?.()
        this.stopFetchUser = undefined
    }
}

export { AuthStore, AppStore }
