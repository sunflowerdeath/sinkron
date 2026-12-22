import { observer } from "mobx-react-lite"
import { OrienteProvider } from "oriente"
import { useMemo } from "react"
import { createRoot } from "react-dom/client"
import { useTitle } from "react-use"
import { Router, Switch, Route, Redirect } from "wouter"

import { RootStore, SkriptonStoreContext } from "./store"
import { LoginView } from "./views/loginView"

const MainView = observer(() => {
    return <div>MAIN VIEW</div>
})

const Root = observer(() => {
    useTitle("skripton")

    const store = useMemo(() => {
        const store = new RootStore()
        // @ts-expect-error expose store globally for debugging
        window.store = store
        return store
    }, [])

    return (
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
    )
})

const root = createRoot(document.getElementById("root")!)
root.render(<Root />)
