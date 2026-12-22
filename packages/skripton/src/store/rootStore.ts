import { AuthStore, AuthData } from "@sinkron/auth"
import Cookies from "js-cookie"
import { Logger, pino } from "pino"

import { User } from "../entities"
import { env } from "../env"
import { SkriptonStore } from "./skriptonStore"

const SKRIPTON_AUTH_COOKIE = "skripton-auth-token"
const SINKRON_AUTH_COOKIE = "sinkron-auth-token"

class RootStore {
    auth: AuthStore
    skripton?: SkriptonStore
    logger: Logger<string>

    constructor() {
        this.auth = new AuthStore({
            localStorageAuthTokenKey: "skripton_auth_token",
            localStorageUserKey: "skripton_user",
            baseUrl: env.urls.app.api,
            onAuth: (props: AuthData) => this.onAuth(props),
            onLogout: () => this.onLogout(),
        })
        this.logger = pino({ level: "debug" })
    }

    onAuth(props: AuthData) {
        const { token, user, fromLocalStorage } = props
        Cookies.set(SINKRON_AUTH_COOKIE, token)
        Cookies.set(SKRIPTON_AUTH_COOKIE, token)
        this.skripton = new SkriptonStore({
            user: user as User,
            rootStore: this,
            logger: this.logger,
        })
        if (fromLocalStorage) this.skripton.fetchUser()
    }

    onLogout() {
        this.skripton?.dispose()
        this.skripton = undefined
        Cookies.remove(SINKRON_AUTH_COOKIE)
        Cookies.remove(SKRIPTON_AUTH_COOKIE)
        history.pushState({}, "", "/")
    }

    logout() {
        this.auth.logout()
    }
}

export { RootStore }
