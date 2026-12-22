import { Api } from "@sinkron/utils/api"
import { autoRetry } from "@sinkron/utils/autoRetry"
import { makeObservable, autorun, toJS } from "mobx"
import { Logger } from "pino"

import { User } from "../entities"
import { env } from "../env"
import { RootStore } from "./rootStore"

type SkriptonStoreProps = {
    user: User
    logger: Logger<string>
    rootStore: RootStore
}

class SkriptonStore {
    user: User
    logger: Logger<string>
    rootStore: RootStore
    isUserFetched = false
    stopFetchUser?: () => void
    api: Api

    constructor(props: SkriptonStoreProps) {
        const { user, logger, rootStore } = props
        this.user = user
        this.logger = logger
        this.rootStore = rootStore

        this.api = new Api({
            baseUrl: env.urls.app.api,
            onAuthFailed: () => this.logout(),
        })

        makeObservable(this, {
            user: true,
        })

        autorun(() => {
            const json = JSON.stringify(toJS(this.user))
            localStorage.setItem("skripton_user", json)
        })
    }

    async fetchUser() {
        this.stopFetchUser?.()
        this.stopFetchUser = autoRetry(async (retry) => {
            this.logger.debug("Fetching user...")
            const fetchUserRes = await this.api.fetchJson<User>("profile")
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

    dispose() {
        this.stopFetchUser?.()
        this.stopFetchUser = undefined
    }

    logout() {
        this.rootStore.logout()
    }
}

export { SkriptonStore }
