import { jsx, jsxs } from "react/jsx-runtime";
import { Button, Col, Input } from "@sinkron/ui";
import { validateEmail } from "@sinkron/utils/validations";
import { observer } from "mobx-react-lite";
import { fromPromise } from "mobx-utils";
import { useState } from "react";
import { Api } from "@sinkron/utils/api";
import { makeObservable } from "mobx";
const fetchPromiseErrorMessage = (promise)=>{
    if (null === promise) return;
    if ("rejected" === promise.state) return "Couldn't send request";
    if ("fulfilled" === promise.state) {
        const res = promise.value;
        if (!res.isOk) return res.error.message;
    }
};
const EmailStep = observer((props)=>{
    const { onComplete, authStore } = props;
    const [email, setEmail] = useState("");
    const isValid = validateEmail(email);
    const [issueOtpState, setIssueOtpState] = useState(null);
    const issueOtp = ()=>{
        const state = authStore.issueOtp(email);
        state.then((res)=>{
            if (res.isOk) onComplete(res.value);
        });
        setIssueOtpState(fromPromise(state));
    };
    const onKeyPress = (event)=>{
        if ("Enter" === event.key) {
            if (isValid) issueOtp();
        }
    };
    return /*#__PURE__*/ jsxs(Col, {
        gap: 16,
        align: "normal",
        children: [
            /*#__PURE__*/ jsx("div", {
                style: {
                    color: "var(--color-error)",
                    height: "1.5rem"
                },
                children: fetchPromiseErrorMessage(issueOtpState)
            }),
            /*#__PURE__*/ jsxs(Col, {
                gap: 4,
                children: [
                    "Enter your email adress:",
                    /*#__PURE__*/ jsx(Input, {
                        value: email,
                        onChange: setEmail,
                        style: {
                            width: "100%"
                        },
                        onKeyPress: onKeyPress,
                        autoFocus: true
                    })
                ]
            }),
            /*#__PURE__*/ jsx(Button, {
                onClick: ()=>issueOtp(),
                isDisabled: !isValid || issueOtpState?.state === "pending",
                children: "Continue"
            })
        ]
    });
});
const PasswordStep = observer((props)=>{
    const { authStore, onGoBack, otp } = props;
    const [password, setPassword] = useState("");
    const isValid = 6 === password.length;
    const [authState, setAuthState] = useState(null);
    const auth = ()=>{
        const state = authStore.authByOtp({
            id: otp.id,
            password,
            client_string: "TODO"
        });
        setAuthState(fromPromise(state));
    };
    const onKeyPress = (event)=>{
        if ("Enter" === event.key) {
            if (isValid) auth();
        }
    };
    return /*#__PURE__*/ jsxs(Col, {
        gap: 16,
        align: "normal",
        children: [
            /*#__PURE__*/ jsx("div", {
                style: {
                    color: "var(--color-error)",
                    height: "1.5rem"
                },
                children: fetchPromiseErrorMessage(authState)
            }),
            /*#__PURE__*/ jsxs(Col, {
                gap: 4,
                children: [
                    /*#__PURE__*/ jsx("div", {
                        children: "Enter code from your email:"
                    }),
                    /*#__PURE__*/ jsx(Input, {
                        value: password,
                        onChange: setPassword,
                        style: {
                            width: "100%"
                        },
                        onKeyPress: onKeyPress,
                        autoFocus: true
                    }),
                    /*#__PURE__*/ jsxs("div", {
                        style: {
                            color: "var(--color-secondary)"
                        },
                        children: [
                            'Code has been sent to "',
                            otp.email,
                            '"'
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ jsx(Button, {
                onClick: auth,
                isDisabled: !isValid || authState?.state === "pending",
                children: "Continue"
            }),
            /*#__PURE__*/ jsx(Button, {
                onClick: onGoBack,
                kind: "transparent",
                children: "Use another email"
            })
        ]
    });
});
const AuthView = observer((props)=>{
    const { authStore } = props;
    const [authState, setAuthState] = useState({
        step: "email"
    });
    return "email" === authState.step ? /*#__PURE__*/ jsx(EmailStep, {
        authStore: authStore,
        onComplete: (otp)=>setAuthState({
                step: "code",
                otp
            })
    }) : /*#__PURE__*/ jsx(PasswordStep, {
        authStore: authStore,
        onGoBack: ()=>setAuthState({
                step: "email"
            }),
        otp: authState.otp
    });
});
function _define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
class AuthStore {
    authFromLocalStorage() {
        const authToken = localStorage.getItem(this.props.localStorageAuthTokenKey);
        const user = localStorage.getItem(this.props.localStorageUserKey);
        if (null !== authToken && null !== user) {
            this.authToken = authToken;
            this.props.onAuth({
                token: authToken,
                user: JSON.parse(user),
                fromLocalStorage: true
            });
        }
    }
    async issueOtp(email) {
        return await this.api.fetchJson("issue_otp", {
            method: "POST",
            body: {
                email
            }
        });
    }
    async authByOtp(props) {
        const res = await this.api.fetchJson("auth_by_otp", {
            method: "POST",
            body: props
        });
        if (!res.isOk) return res;
        const { user, token } = res.value;
        localStorage.setItem(this.props.localStorageAuthTokenKey, token);
        localStorage.setItem(this.props.localStorageUserKey, JSON.stringify(user));
        this.authToken = token;
        this.props.onAuth({
            token,
            user: user,
            fromLocalStorage: false
        });
        console.log("Logged in");
        return res;
    }
    logout() {
        if (void 0 === this.authToken) return;
        console.log("Logout");
        localStorage.removeItem(this.props.localStorageAuthTokenKey);
        localStorage.removeItem(this.props.localStorageUserKey);
        this.authToken = void 0;
        this.props.onLogout();
    }
    constructor(props){
        _define_property(this, "props", void 0);
        _define_property(this, "api", void 0);
        _define_property(this, "authToken", void 0);
        this.props = props;
        this.api = new Api({
            baseUrl: props.baseUrl,
            onAuthFailed: ()=>this.logout()
        });
        makeObservable(this, {
            authToken: true
        });
        setTimeout(()=>this.authFromLocalStorage());
    }
}
export { AuthStore, AuthView };
