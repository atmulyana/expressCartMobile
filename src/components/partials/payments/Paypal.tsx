/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { Button, Icon, SubmittingIndicator, Text } from '@/components';
import { useConfig, useLang, useMount, useNavHelpers, useRefCallback, useStyles, useSubmitPromise } from '@/hooks';
import { serverUrl } from '@/libs/server';
import { PaymentConfig } from '@/types';
import CookieManager, { type Cookie } from '@preeternal/react-native-cookie-manager';
import { str } from '@react-input-validator/native';
import { emptyArray, emptyString } from 'javascript-common';
import React from 'react';
import { Alert, Modal } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';

enum PaymenStatus {
    Success = 0,
    Cancelled = 1,
    Error = 2,
    EmptyCart = 3,
};
const rootUrl = serverUrl(emptyString as '');

export default function Paypal({paymentConfig}: {paymentConfig: PaymentConfig}) {
    const config = useConfig();
    const lang = useLang();
    const nav = useNavHelpers();
    const styles = useStyles();
    const submit = useSubmitPromise();

    const [cookies, setCookies] = React.useState<Cookie[]>(emptyArray);
    useMount(() => {
        CookieManager.get(rootUrl).then(cookies => {
            setCookies(Object.values(cookies));
        });
    });

    const [state, _setState] = React.useState({
        inProcess: false,
        isLoading: false,
        paypalVisible: false,
    });
    const setState = useRefCallback((newState: Partial<typeof state>) => {
        _setState(oldState => ({...oldState, ...newState}));
    });

    const setPaymentStatus = React.useCallback(async (code: PaymenStatus, url?: string) => {
        setState({paypalVisible: false});

        /* Resets cookies because after `WebView` closes, the cookies are gone */
        for (let cookie of cookies) {
            await CookieManager.set(rootUrl, cookie);
        }

        switch (code) {
            case PaymenStatus.Success:
                let queryIdx = url?.indexOf('?') ?? -1;
                let query = url && queryIdx >= 0 ? url.substring(queryIdx) : emptyString; 
                await submit({
                    url: `/paypal/checkout_return${query}`,
                    data: null,
                });
                break;
            case PaymenStatus.Cancelled:
                //It's better to delete order from database (should be done in '/paypal/checkout_cancel' route handler in server app)
                Alert.alert(lang("Payment Status"), lang("The payment was cancelled"));
                break;
            case PaymenStatus.Error:
                nav.goto('/checkout/payment', true);
                break;
            case PaymenStatus.EmptyCart:
                nav.goHome();
                break;
        }
    }, [cookies, nav, setState, submit]);

    return <>
        <Text style={styles.para4}>{paymentConfig.description}</Text>
        <Button
            loadingAware
            onPress={() => setState({isLoading: true, paypalVisible: true})}
            pressedStyle={styles.get('btn-success')}
            style={styles.array('btn-outline-success', 'start')}
            submittingAware
        >{str(lang('Pay with ${method}'), {method: 'Paypal'})}</Button>
        <Modal
            onDismiss={() => setState({inProcess: false})}
            onShow={() => setState({inProcess: true})}
            visible={state.paypalVisible}
        ><SafeAreaProvider><SafeAreaInsetsContext.Consumer>{insets => <>
            <WebView
                cacheMode="LOAD_NO_CACHE"
                onNavigationStateChange={(navState) => {
                    if (navState.url?.includes('paypal.com') /*&& !navState.loading*/) setState({isLoading: false});
                }}
                onShouldStartLoadWithRequest={(request) => {
                    if (request.url == `${rootUrl}/checkout/payment`) {
                        setPaymentStatus(PaymenStatus.Error);
                        return false;
                    }
                    else if (request.url == `${rootUrl}/` || request.url == rootUrl) {
                        setPaymentStatus(PaymenStatus.EmptyCart);
                        return false;
                    }
                    else if (request.url?.startsWith(`${config.baseUrl}/paypal/checkout_cancel`)) {
                        setPaymentStatus(PaymenStatus.Cancelled);
                        return false;
                    }
                    else if (request.url?.startsWith(`${config.baseUrl}/paypal/checkout_return`)) {
                        setPaymentStatus(PaymenStatus.Success, request.url);
                        return false;
                    }
                    return true;
                }}
                sharedCookiesEnabled={true}
                source={state.inProcess ? {uri: `${rootUrl}/paypal/checkout_action`, method: 'POST'} : {html: '<html></html>' }}
                // startInLoadingState={true}
                // renderLoading={() => <SubmittingIndicator visible={true} />}
                style={[{position: 'absolute'}, insets]}
                thirdPartyCookiesEnabled={true}
            />
            <SubmittingIndicator visible={state.isLoading} />
            <Icon
                name="x"
                onPress={() => {
                    setPaymentStatus(PaymenStatus.Cancelled);
                }}
                size={24}
                style={{
                    fontWeight: 'bold',
                    opacity: 0.5,
                    position:'absolute',
                    right: (insets?.right ?? 0) + 2,
                    top: (insets?.top ?? 0) + 2,
                    //zIndex:300001,
                }}
            />
        </>}</SafeAreaInsetsContext.Consumer></SafeAreaProvider></Modal>
    </>;
}