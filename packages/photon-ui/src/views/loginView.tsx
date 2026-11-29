import { observer } from "mobx-react-lite"
import { fromPromise, IPromiseBasedObservable } from "mobx-utils"
import React from "react"
import { useState } from "react"

import { validateEmail } from "../common/validations"
import logoSvg from "../logo2.svg"
import { AuthStore } from "../store"
import { Col, Button, Input, Icon } from "../ui"

type Otp = {
    id: string
    email: string
}

type EmailStepProps = {
    store: AuthStore
    onComplete: (otp: Otp) => void
}

const EmailStep = (props: EmailStepProps) => {
    const { onComplete, store } = props

    const [email, setEmail] = useState("")
    const isValid = validateEmail(email)
    const [issueOtpState, setIssueOtpState] = useState<
        IPromiseBasedObservable<any>
    >(fromPromise.resolve())
    const issueOtp = () => {
        const state = store.issueOtp(email)
        state.then((res) => {
            console.log(res)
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
        <>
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
                isDisabled={!isValid || issueOtpState.state === "pending"}
            >
                Continue
            </Button>
        </>
    )
}

type PasswordStepProps = {
    otp: Otp
    store: AuthStore
    onGoBack: () => void
}

const PasswordStep = (props: PasswordStepProps) => {
    const { onGoBack, otp, store } = props

    const [password, setPassword] = useState("")
    const isValid = password.length === 6
    const [verifyOtpState, setVerifyOtpState] = useState<
        IPromiseBasedObservable<any>
    >(fromPromise.resolve())

    const verifyOtp = () => {
        const state = store.verifyOtp(otp.id, password)
        setVerifyOtpState(fromPromise(state))
    }

    const onKeyPress = (event: React.KeyboardEvent) => {
        if (event.key === "Enter") {
            if (isValid) verifyOtp()
        }
    }

    return (
        <>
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
                onClick={verifyOtp}
                isDisabled={!isValid || verifyOtpState.state === "pending"}
            >
                Continue
            </Button>
            <Button onClick={onGoBack} kind="transparent">
                Use another email
            </Button>
        </>
    )
}

type LoginState = { step: "email" } | { step: "code"; otp: Otp }

type LoginViewProps = {
    store: AuthStore
}

const LoginView = observer((props: LoginViewProps) => {
    const { store } = props
    const [loginState, setLoginState] = useState<LoginState>({ step: "email" })
    return (
        <Col
            align="normal"
            justify="center"
            style={{
                height: "100%",
                width: 320,
                margin: "auto",
                paddingTop: "3rem",
            }}
            gap={16}
        >
            <Icon
                svg={logoSvg}
                style={{
                    alignSelf: "center",
                    width: "100%",
                    height: "auto",
                }}
                fill="#8B008B"
            />
            {loginState.step === "email" ? (
                <EmailStep
                    onComplete={(otp: Otp) =>
                        setLoginState({ step: "code", otp })
                    }
                    store={store}
                />
            ) : (
                <PasswordStep
                    onGoBack={() => setLoginState({ step: "email" })}
                    otp={loginState.otp}
                    store={store}
                />
            )}
        </Col>
    )
})

export { LoginView }
