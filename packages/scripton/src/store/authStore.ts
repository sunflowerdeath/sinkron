import { Api } from "@sinkron/utils"
import Cookies from "js-cookie"
import { makeObservable, autorun } from "mobx"

import { User, Otp } from "../entities"
import { SkriptonStore } from "./skriptonStore"

type VerifyOtpResponse = {
    user: User
    token: string
}

const LOCAL_STORAGE_AUTH_TOKEN_KEY = "skripton_auth_token"
const LOCAL_STORAGE_USER_KEY = "skripton_user"
const SKRIPTON_AUTH_COOKIE = "skripton-auth-token"
const SINKRON_AUTH_COOKIE = "sinkron-auth-token"

class AuthStore {
    api: Api
    authToken?: string
    appStore?: SkriptonStore

    constructor() {
        this.api = new Api({
            baseUrl: "url", // TODO
            onAuthFailed: () => this.logout(),
        })

        const authToken = localStorage.getItem(LOCAL_STORAGE_AUTH_TOKEN_KEY)
        const user = localStorage.getItem(LOCAL_STORAGE_USER_KEY)
        if (authToken !== null && user !== null) {
            this.authToken = authToken
            this.appStore = new SkriptonStore({
                authStore: this,
                user: JSON.parse(user),
            })
            this.appStore.fetchUser()
        }

        makeObservable(this, {
            appStore: true,
            authToken: true,
        })

        autorun(() => {
            if (this.authToken !== undefined) {
                Cookies.set(SINKRON_AUTH_COOKIE, this.authToken)
                Cookies.set(SKRIPTON_AUTH_COOKIE, this.authToken)
            } else {
                Cookies.remove(SINKRON_AUTH_COOKIE)
                Cookies.remove(SKRIPTON_AUTH_COOKIE)
            }
        })
    }

    async issueOtp(email: string) {
        return await this.api.fetchJson<Otp>("/api/auth/issue_otp", {
            method: "POST",
            body: { email },
        })
    }

    async verifyOtp(id: string, password: string) {
        const res = await this.api.fetchJson<VerifyOtpResponse>(
            "/api/auth/verify_otp",
            {
                method: "POST",
                body: { id, password, client_string: "TEST" },
            },
        )
        if (!res.isOk) return res
        const { user, token } = res.value
        localStorage.setItem(LOCAL_STORAGE_AUTH_TOKEN_KEY, token)
        localStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(user))
        this.authToken = token
        this.appStore = new SkriptonStore({
            authStore: this,
            user,
        })
        console.log(`Logged in as "${user.email}"`)
    }

    logout() {
        console.log("Logout")
        localStorage.removeItem(LOCAL_STORAGE_AUTH_TOKEN_KEY)
        localStorage.removeItem(LOCAL_STORAGE_USER_KEY)
        this.authToken = undefined
        this.appStore?.dispose()
        this.appStore = undefined
        history.pushState({}, "", "/")
    }
}

export { AuthStore, LOCAL_STORAGE_USER_KEY }
