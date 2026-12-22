import { AuthStore, AuthData } from "@sinkron/auth"
import Cookies from "js-cookie"
import { makeObservable } from "mobx"
import { Logger, pino } from "pino"

import { User } from "../entities"
import { env } from "../env"
import { PhotonStore } from "./photonStore"

const PHOTON_AUTH_COOKIE = "photon-auth-token"
const SINKRON_AUTH_COOKIE = "sinkron-auth-token"

class RootStore {
    auth: AuthStore
    photon?: PhotonStore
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
        makeObservable(this, {
            photon: true,
        })
    }

    onAuth(props: AuthData) {
        const { token, user, fromLocalStorage } = props
        Cookies.set(PHOTON_AUTH_COOKIE, token)
        Cookies.set(SINKRON_AUTH_COOKIE, token)
        this.photon = new PhotonStore({
            user: user as User,
            rootStore: this,
            logger: this.logger,
        })
        if (fromLocalStorage) this.photon.fetchUser()
    }

    onLogout() {
        this.photon?.dispose()
        this.photon = undefined
        Cookies.remove(SINKRON_AUTH_COOKIE)
        Cookies.remove(PHOTON_AUTH_COOKIE)
        history.pushState({}, "", "/")
    }

    logout() {
        this.auth.logout()
    }
}

export { RootStore }
