import { observer } from "mobx-react-lite"
import { OrienteProvider } from "oriente"
import { useMemo } from "react"
import { createRoot } from "react-dom/client"
import { useTitle } from "react-use"
import { Router, Switch, Route, Redirect } from "wouter"

import { RootStore, RootStoreContext, SkriptonStoreContext } from "./store"

const MainView = observer(() => {
    return <div>MAIN VIEW</div>
})

import logoSvg from "./logo.svg"
import { AuthView, AuthStore } from "@sinkron/auth"
import { Col, Icon } from "@sinkron/ui"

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

const Root = observer(() => {
    useTitle("Skripton")

    const store = useMemo(() => {
        const store = new RootStore()
        // @ts-expect-error expose store globally for debugging
        window.store = store
        return store
    }, [])

    return (
        <RootStoreContext value={store}>
            <OrienteProvider>
                <Router>
                    {store.skripton ? (
                        <SkriptonStoreContext value={store.skripton}>
                            <MainView />
                        </SkriptonStoreContext>
                    ) : (
                        <Switch>
                            <Route
                                path="/"
                                children={() => (
                                    <LoginView authStore={store.auth} />
                                )}
                            />
                            <Redirect to="/" />
                        </Switch>
                    )}
                </Router>
            </OrienteProvider>
        </RootStoreContext>
    )
})

const root = createRoot(document.getElementById("root")!)
root.render(<Root />)
