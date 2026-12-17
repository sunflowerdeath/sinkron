import { observer } from "mobx-react-lite"
import { OrienteProvider } from "oriente"
import { useMemo } from "react"
import { createRoot } from "react-dom/client"
import { useTitle } from "react-use"
import { Router, Switch, Route, Redirect } from "wouter"

import { InitStore, InitStoreContext, PhotonStoreContext } from "./store"
import { LoginView } from "./views/loginView"
import { MainView } from "./views/mainView"

const Root = observer(() => {
    useTitle("Photon")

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
                        <PhotonStoreContext value={store.photonStore}>
                            <MainView />
                        </PhotonStoreContext>
                    ) : (
                        <Switch>
                            <Route
                                path="/"
                                children={() => <LoginView store={store} />}
                            />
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
