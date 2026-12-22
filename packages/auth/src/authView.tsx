import { Col, Button, Input } from "@sinkron/ui"
import { FetchApiError } from "@sinkron/utils/api"
import { ResultType } from "@sinkron/utils/result"
import { validateEmail } from "@sinkron/utils/validations"
import { observer } from "mobx-react-lite"
import { fromPromise, IPromiseBasedObservable } from "mobx-utils"
import React from "react"
import { useState } from "react"

import { AuthStore, Otp, AuthByOtpResponse } from "./authStore"

type EmailStepProps = {
    authStore: AuthStore
    onComplete: (otp: Otp) => void
}

type FetchPromiseObservable<T> = IPromiseBasedObservable<
    ResultType<T, FetchApiError>
>

const fetchPromiseErrorMessage = <T,>(
    promise: FetchPromiseObservable<T> | null,
): string | undefined => {
    if (promise === null) return undefined
    if (promise.state === "rejected") {
        return "Couldn't send request"
    }
    if (promise.state === "fulfilled") {
        const res = promise.value
        if (!res.isOk) return res.error.message
    }
    return undefined
}

const EmailStep = observer((props: EmailStepProps) => {
    const { onComplete, authStore } = props

    const [email, setEmail] = useState("")
    const isValid = validateEmail(email)
    const [issueOtpState, setIssueOtpState] =
        useState<FetchPromiseObservable<Otp> | null>(null)
    const issueOtp = () => {
        const state = authStore.issueOtp(email)
        state.then((res) => {
            if (res.isOk) onComplete(res.value)
        })
        setIssueOtpState(fromPromise(state))
    }

    const onKeyPress = (event: React.KeyboardEvent) => {
        if (event.key === "Enter") {
            if (isValid) issueOtp()
        }
    }

    return (
        <Col gap={16} align="normal">
            <div style={{ color: "var(--color-error)", height: "1.5rem" }}>
                {fetchPromiseErrorMessage(issueOtpState)}
            </div>
            <Col gap={4}>
                Enter your email adress:
                <Input
                    value={email}
                    onChange={setEmail}
                    style={{ width: "100%" }}
                    onKeyPress={onKeyPress}
                    autoFocus
                />
            </Col>
            <Button
                onClick={() => issueOtp()}
                isDisabled={!isValid || issueOtpState?.state === "pending"}
            >
                Continue
            </Button>
        </Col>
    )
})

type PasswordStepProps = {
    authStore: AuthStore
    otp: Otp
    onGoBack: () => void
}

const PasswordStep = observer((props: PasswordStepProps) => {
    const { authStore, onGoBack, otp } = props

    const [password, setPassword] = useState("")
    const isValid = password.length === 6
    const [authState, setAuthState] =
        useState<FetchPromiseObservable<AuthByOtpResponse> | null>(null)

    const auth = () => {
        const state = authStore.authByOtp({
            id: otp.id,
            password,
            client_string: "TODO", // TODO client string
        })
        setAuthState(fromPromise(state))
    }

    const onKeyPress = (event: React.KeyboardEvent) => {
        if (event.key === "Enter") {
            if (isValid) auth()
        }
    }

    return (
        <Col gap={16} align="normal">
            <div style={{ color: "var(--color-error)", height: "1.5rem" }}>
                {fetchPromiseErrorMessage(authState)}
            </div>
            <Col gap={4}>
                <div>Enter code from your email:</div>
                <Input
                    value={password}
                    onChange={setPassword}
                    style={{ width: "100%" }}
                    onKeyPress={onKeyPress}
                    autoFocus
                />
                <div style={{ color: "var(--color-secondary)" }}>
                    Code has been sent to "{otp.email}"
                </div>
            </Col>
            <Button
                onClick={auth}
                isDisabled={!isValid || authState?.state === "pending"}
            >
                Continue
            </Button>
            <Button onClick={onGoBack} kind="transparent">
                Use another email
            </Button>
        </Col>
    )
})

type AuthViewProps = {
    authStore: AuthStore
}

type AuthState = { step: "email" } | { step: "code"; otp: Otp }

const AuthView = observer((props: AuthViewProps) => {
    const { authStore } = props
    const [authState, setAuthState] = useState<AuthState>({ step: "email" })
    return authState.step === "email" ? (
        <EmailStep
            authStore={authStore}
            onComplete={(otp: Otp) => setAuthState({ step: "code", otp })}
        />
    ) : (
        <PasswordStep
            authStore={authStore}
            onGoBack={() => setAuthState({ step: "email" })}
            otp={authState.otp}
        />
    )
})

export { AuthView }
