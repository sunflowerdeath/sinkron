import Cookies from "js-cookie"
import { makeObservable, autorun } from "mobx"

import { Api } from "../api"
import { User, Otp } from "../entities"
import { env } from "../env"
import { PhotonStore } from "./photonStore"

type VerifyOtpResponse = {
    user: User
    token: string
}

export type InitStoreProps = {}

// Local storage key names
const AUTH_TOKEN_KEY = "photon_auth_token"
const USER_KEY = "photon_user"

const AUTH_COOKIE = "sinkron-auth-token"

class InitStore {
    authToken?: string
    photonStore?: PhotonStore
    api: Api

    constructor(props: InitStoreProps) {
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
                this.photonStore = new PhotonStore({
                    initStore: this,
                    user: JSON.parse(user),
                })
                this.photonStore.fetchUser()
            }
        }

        makeObservable(this, {
            photonStore: true,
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
        this.photonStore = new PhotonStore({
            initStore: this,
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
        this.photonStore?.dispose()
        this.photonStore = undefined
        history.pushState({}, "", "/")
    }
}

export { InitStore, USER_KEY }
