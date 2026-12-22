import { AuthView, AuthStore } from "@sinkron/auth"
import { Col, Icon } from "@sinkron/ui"
import { observer } from "mobx-react-lite"

import logoSvg from "../logo.svg"

type LoginViewProps = {
    authStore: AuthStore
}

const LoginView = observer((props: LoginViewProps) => {
    const { authStore } = props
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
                fill="var(--color-secondary)"
            />
            <AuthView authStore={authStore} />
        </Col>
    )
})

export { LoginView }

