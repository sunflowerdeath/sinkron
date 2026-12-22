import { observer } from "mobx-react-lite"
import { OrienteProvider } from "oriente"
import { useMemo } from "react"
import { createRoot } from "react-dom/client"
import { useTitle } from "react-use"
import { Router, Switch, Route, Redirect } from "wouter"

import { RootStore, PhotonStoreContext } from "./store"
import { LoginView } from "./views/loginView"
import { MainView } from "./views/mainView"

const Root = observer(() => {
    useTitle("photon")

    const store = useMemo(() => {
        const store = new RootStore()
        // @ts-expect-error expose store globally for debugging
        window.store = store
        return store
    }, [])

    return (
        <OrienteProvider>
            <Router>
                {store.photon ? (
                    <PhotonStoreContext value={store.photon}>
                        <MainView />
                    </PhotonStoreContext>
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
    )
})

const root = createRoot(document.getElementById("root")!)
root.render(<Root />)
