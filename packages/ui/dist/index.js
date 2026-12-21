import { Col, Flex, Menu, MenuItem, Modal, Row, mergeRefs as external_oriente_mergeRefs, omitStyleProps as external_oriente_omitStyleProps, useModal, useStyles as external_oriente_useStyles, useTaply, useToast } from "oriente";
import { jsx, jsxs } from "react/jsx-runtime";
import { createElement, forwardRef as external_react_forwardRef, useEffect, useMemo, useRef, useState as external_react_useState } from "react";
import { fromPromise } from "mobx-utils";
import { Observer, observer } from "mobx-react-lite";
import { Link } from "wouter";
import { omit } from "lodash-es";
import { useMedia } from "react-use";
import "@maskito/react";
import outlined_close from "@material-design-icons/svg/outlined/close.svg";
import expand_more from "@material-design-icons/svg/outlined/expand_more.svg";
const actionStateView_PendingComponent = ()=>/*#__PURE__*/ jsx("div", {
        style: {
            color: "var(--color-secondary)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 120
        },
        className: "fadeInDelay",
        children: "Loading..."
    });
const actionStateView_ErrorComponent = (props)=>/*#__PURE__*/ jsxs("div", {
        style: {
            color: "var(--color-error)"
        },
        children: [
            "Error: ",
            props.children
        ]
    });
const actionStateViewDefaultProps = {
    ErrorComponent: actionStateView_ErrorComponent,
    PendingComponent: actionStateView_PendingComponent
};
const ActionStateView = observer((props)=>{
    const { state, ErrorComponent, PendingComponent, children } = {
        ...actionStateViewDefaultProps,
        ...props
    };
    const wasInitiallyFulfilled = useMemo(()=>"fulfilled" === state.state, []);
    if ("pending" === state.state) return /*#__PURE__*/ jsx(PendingComponent, {});
    if ("rejected" === state.state) {
        const error = state.value;
        const message = error instanceof Error ? String(error.message) : "Unknown error";
        return /*#__PURE__*/ jsx(ErrorComponent, {
            children: message
        });
    }
    return /*#__PURE__*/ jsx(Observer, {
        children: ()=>/*#__PURE__*/ jsx("div", {
                className: wasInitiallyFulfilled ? "" : "fadeIn",
                children: ("function" == typeof children ? children(state.value) : children) || null
            })
    });
});
const makeInitialActionState = ()=>fromPromise.resolve({});
const initialActionState = makeInitialActionState();
const useActionState = (initialValue = null)=>external_react_useState(fromPromise.resolve(initialValue));
const buttonStyles = (props, { isFocused, isHovered })=>{
    const size = "s" === props.size ? 45 : 60;
    return {
        root: {
            color: "faint" === props.kind ? isHovered ? "var(--color-text)" : "var(--color-secondary)" : "var(--color-text)",
            textDecoration: "none",
            height: size,
            flexShrink: 0,
            minWidth: size,
            boxSizing: "border-box",
            justifyContent: "center",
            padding: "0 8px",
            display: "flex",
            alignItems: "center",
            cursor: props.isDisabled ? "not-allowed" : "pointer",
            outline: "none",
            userSelect: "none",
            background: isHovered ? "var(--color-hover)" : "transparent" === props.kind || "faint" === props.kind ? "transparent" : "var(--color-elem)",
            opacity: props.isDisabled ? 0.5 : 1,
            boxShadow: isFocused ? "inset 0 0 0 2px #ccc" : "none",
            WebkitTapHighlightColor: "transparent"
        }
    };
};
const Button = /*#__PURE__*/ external_react_forwardRef((props, ref)=>{
    const { as, children, onClick, isDisabled, onChangeTapState, preventFocusSteal, ...rest } = props;
    const Component = as || "div";
    const { tapState, render } = useTaply({
        onClick,
        isDisabled,
        onChangeTapState,
        preventFocusSteal
    });
    const styles = external_oriente_useStyles(buttonStyles, [
        props,
        tapState
    ]);
    return render((attrs, taplyRef)=>/*#__PURE__*/ createElement(Component, {
            ...omit(rest, [
                "kind"
            ]),
            style: styles.root,
            ...attrs,
            ref: external_oriente_mergeRefs(ref, taplyRef)
        }, children));
});
const LinkButton = /*#__PURE__*/ external_react_forwardRef((props, ref)=>{
    const { to, ...rest } = props;
    return /*#__PURE__*/ jsx(Button, {
        as: Link,
        ref: ref,
        to: to,
        ...rest
    });
});
const ButtonsGrid = (props)=>/*#__PURE__*/ jsx("div", {
        style: {
            display: 'grid',
            maxWidth: 400,
            width: "100%",
            gridTemplateColumns: 'repeat(2, 1fr)',
            gridGap: 8,
            boxSizing: "border-box",
            ...props.style
        },
        children: props.children
    });
const mobileDialogStyles = {
    window: {
        background: "var(--color-background)",
        padding: 15,
        width: "100%"
    },
    container: {
        alignItems: "flex-end"
    },
    overlay: {
        background: "rgba(15,15,15,.55)"
    }
};
const desktopDialogStyles = {
    window: {
        background: "var(--color-background)",
        padding: 20,
        width: 400
    },
    container: {
        paddingTop: 40,
        alignItems: "center"
    },
    overlay: {
        background: "rgba(15,15,15,.55)"
    }
};
const Dialog = (props)=>{
    const isMobile = useMedia("(max-width: 767px)");
    const dialogStyles = isMobile ? mobileDialogStyles : desktopDialogStyles;
    return /*#__PURE__*/ jsx(Modal, {
        styles: [
            dialogStyles,
            props.styles
        ],
        ...props
    });
};
const useDialog = (children)=>useModal({
        Component: Dialog,
        children
    });
const headingStyles = {
    root: {
        fontSize: 24,
        fontWeight: 600,
        margin: 0
    }
};
const Heading = /*#__PURE__*/ external_react_forwardRef((props, ref)=>{
    const { children, ...rest } = external_oriente_omitStyleProps(props);
    const styles = external_oriente_useStyles(headingStyles, [
        props
    ]);
    return /*#__PURE__*/ jsx("h1", {
        style: styles.root,
        ...rest,
        ref: ref,
        children: children
    });
});
const defaultIconProps = {
    size: 24,
    fill: "currentColor"
};
const Icon = (inProps)=>{
    const props = {
        ...defaultIconProps,
        ...inProps
    };
    const { svg, size, fill, style } = props;
    return /*#__PURE__*/ jsx("div", {
        style: {
            width: size,
            height: size,
            fill,
            ...style
        },
        dangerouslySetInnerHTML: {
            __html: svg
        },
        className: "icon"
    });
};
const inputStyles = (props, isFocused)=>({
        root: {
            width: props.stretch ? "100%" : "auto",
            border: isFocused ? "2px solid white" : "2px solid #999",
            color: "var(--text-color)",
            fontSize: "1rem",
            background: "transparent",
            height: "s" === props.height ? 45 : 60,
            padding: "0 8px",
            boxSizing: "border-box",
            outline: "none"
        }
    });
const Input = /*#__PURE__*/ external_react_forwardRef((props, ref)=>{
    const { value, onChange, autoFocus, onFocus, onBlur, isDisabled, ...rest } = external_oriente_omitStyleProps(props);
    const [isFocused, setIsFocused] = external_react_useState(false);
    const styles = external_oriente_useStyles(inputStyles, [
        props,
        isFocused
    ]);
    const autofocusRef = useRef(null);
    useEffect(()=>{
        if (autoFocus) setTimeout(()=>autofocusRef.current?.focus(), 0);
    }, []);
    return /*#__PURE__*/ jsx("input", {
        ref: external_oriente_mergeRefs(ref, autofocusRef),
        type: "text",
        ...rest,
        disabled: isDisabled,
        value: value,
        onChange: (e)=>onChange?.(e.target.value),
        style: styles.root,
        onFocus: ()=>{
            setIsFocused(true);
            onFocus?.();
        },
        onBlur: ()=>{
            setIsFocused(false);
            onBlur?.();
        }
    });
});
const menuItemStyles = (props, state)=>({
        root: {
            padding: 10,
            cursor: "default",
            background: state.isSelected ? "#666" : "none",
            color: props.isDisabled ? "var(--color-secondary)" : "var(--color-text)"
        }
    });
const StyledMenuItem = (props)=>{
    const { styles, ...rest } = props;
    return /*#__PURE__*/ jsx(MenuItem, {
        styles: [
            menuItemStyles,
            styles
        ],
        ...rest
    });
};
const menuStyles = {
    list: {
        background: "#555",
        padding: 8,
        boxSizing: "border-box",
        boxShadow: "rgb(51 51 51 / 40%) 0px 0px 12px 0px,rgb(51 51 51 / 40%) 0px 0px 2px 0px"
    }
};
const StyledMenu = (props)=>{
    const { styles, ...rest } = props;
    return /*#__PURE__*/ jsx(Menu, {
        styles: [
            menuStyles,
            styles
        ],
        ...rest
    });
};
const modalStyles = {
    overlay: {
        background: "rgba(15,15,15,.5)"
    },
    window: {
        background: "var(--color-background)",
        padding: 20
    },
    container: {
        paddingTop: 40
    }
};
const StyledModal = (props)=>/*#__PURE__*/ jsx(Modal, {
        ...props,
        styles: [
            modalStyles,
            props.styles
        ]
    });
const Select = (props)=>{
    const { value, onChange, options, placeholder, isClearable, style } = props;
    const selectedOption = void 0 !== value ? options.find((o)=>o.value === value) : void 0;
    const menu = ()=>0 === options.length ? /*#__PURE__*/ jsx(Row, {
            style: {
                color: "#999",
                height: 45
            },
            align: "center",
            children: "No items"
        }) : options.map((option)=>/*#__PURE__*/ jsx(StyledMenuItem, {
                value: option.value,
                onSelect: ()=>onChange(option.value),
                children: option.label
            }, option.value));
    return /*#__PURE__*/ jsx(StyledMenu, {
        menu: menu,
        matchWidth: true,
        autoSelectFirstItem: false,
        maxHeight: 240,
        placement: {
            padding: 8
        },
        children: (ref, { open })=>/*#__PURE__*/ jsxs(Row, {
                style: {
                    height: 60,
                    border: "2px solid #999",
                    padding: "0 8px",
                    alignSelf: "normal",
                    boxSizing: "border-box",
                    cursor: "default",
                    ...style
                },
                align: "center",
                ref: ref,
                onClick: open,
                gap: 8,
                children: [
                    /*#__PURE__*/ jsx("div", {
                        style: {
                            flexGrow: 1
                        },
                        children: selectedOption ? selectedOption.label : /*#__PURE__*/ jsx("div", {
                            style: {
                                color: "#999"
                            },
                            children: placeholder
                        })
                    }),
                    value && isClearable ? /*#__PURE__*/ jsx(Button, {
                        size: "s",
                        onClick: ()=>onChange(void 0),
                        children: /*#__PURE__*/ jsx(Icon, {
                            svg: outlined_close
                        })
                    }) : /*#__PURE__*/ jsx(Icon, {
                        svg: expand_more
                    })
                ]
            })
    });
};
const toastDefaultProps = {
    variant: "default"
};
const toastStyles = (props)=>({
        root: {
            color: "white",
            background: "default" === props.variant ? "#777" : "#a33",
            padding: "12px 32px 12px 16px",
            marginBottom: 16,
            maxWidth: 400,
            boxSizing: "border-box"
        }
    });
const Toast = (inProps)=>{
    const props = {
        ...toastDefaultProps,
        ...inProps
    };
    const styles = external_oriente_useStyles(toastStyles, [
        props
    ]);
    return /*#__PURE__*/ jsx("div", {
        style: styles.root,
        children: props.children
    });
};
const useStateToast = ()=>{
    const toast = useToast();
    return {
        success: (children)=>{
            toast.show({
                children: /*#__PURE__*/ jsx(Toast, {
                    children: children
                })
            });
        },
        error: (children)=>{
            toast.show({
                children: /*#__PURE__*/ jsx(Toast, {
                    variant: "error",
                    children: children
                })
            });
        }
    };
};
export { ActionStateView, Button, ButtonsGrid, Col, Dialog, Flex, Heading, Icon, Input, LinkButton, Row, Select, StyledMenu as Menu, StyledMenuItem as MenuItem, StyledModal as Modal, Toast, initialActionState, makeInitialActionState, useActionState, useDialog, useStateToast, useToast };
