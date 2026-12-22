import { Api } from "@sinkron/utils/api"
import { makeObservable } from "mobx"

export type Otp = {
    id: string
    email: string
}

export type AuthByOtp = {
    id: string
    password: string
    client_string: string
}

export type AuthByOtpResponse = {
    user: object
    token: string
}

export type AuthData = {
    user: object
    token: string
    fromLocalStorage: boolean
}

type AuthStoreProps = {
    localStorageAuthTokenKey: string
    localStorageUserKey: string
    baseUrl: string
    onAuth: (data: AuthData) => void
    onLogout: () => void
}

class AuthStore {
    props: AuthStoreProps
    api: Api
    authToken?: string

    constructor(props: AuthStoreProps) {
        this.props = props
        this.api = new Api({
            baseUrl: props.baseUrl,
            onAuthFailed: () => this.logout(),
        })

        makeObservable(this, {
            authToken: true,
        })

        setTimeout(() => this.authFromLocalStorage())
    }

    authFromLocalStorage() {
        const authToken = localStorage.getItem(
            this.props.localStorageAuthTokenKey,
        )
        const user = localStorage.getItem(this.props.localStorageUserKey)
        if (authToken !== null && user !== null) {
            this.authToken = authToken
            this.props.onAuth({
                token: authToken,
                user: JSON.parse(user),
                fromLocalStorage: true,
            })
        }
    }

    async issueOtp(email: string) {
        return await this.api.fetchJson<Otp>("issue_otp", {
            method: "POST",
            body: { email },
        })
    }

    async authByOtp(props: AuthByOtp) {
        const res = await this.api.fetchJson<AuthByOtpResponse>("auth_by_otp", {
            method: "POST",
            body: props,
        })
        if (!res.isOk) return res
        const { user, token } = res.value
        localStorage.setItem(this.props.localStorageAuthTokenKey, token)
        localStorage.setItem(
            this.props.localStorageUserKey,
            JSON.stringify(user),
        )
        this.authToken = token
        this.props.onAuth({
            token,
            user: user,
            fromLocalStorage: false,
        })
        console.log("Logged in")
        return res
    }

    logout() {
        if (this.authToken === undefined) return
        console.log("Logout")
        localStorage.removeItem(this.props.localStorageAuthTokenKey)
        localStorage.removeItem(this.props.localStorageUserKey)
        this.authToken = undefined
        this.props.onLogout()
    }
}

export { AuthStore }
