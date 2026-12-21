import { observer } from "mobx-react-lite"
import { OrienteProvider } from "oriente"
import { useMemo } from "react"
import { createRoot } from "react-dom/client"
import { useTitle } from "react-use"
import { Router, Switch, Route, Redirect } from "wouter"

import { InitStore, InitStoreContext, SkriptonStoreContext } from "./store"
import { LoginView } from "./views/loginView"
import { MainView } from "./views/mainView"

const Root = observer(() => {
    useTitle("Skripton")

    const store = useMemo(() => {
        const store = new InitStore({})
        // @ts-expect-error expose store globally for debugging
        window.store = store
        return store
    }, [])

    return (
        <InitStoreContext value={store}>
            <OrienteProvider>
                <Router>
                    {store.photonStore ? (
                        <SkriptonStoreContext value={store.photonStore}>
                            <MainView />
                        </SkriptonStoreContext>
                    ) : (
                        <Switch>
                            <Route path="/" children={() => <LoginView />} />
                            <Redirect to="/" />
                        </Switch>
                    )}
                </Router>
            </OrienteProvider>
        </InitStoreContext>
    )
})

const root = createRoot(document.getElementById("root")!)
root.render(<Root />)
