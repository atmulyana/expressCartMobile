/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { Box, Content, Notification, Text, TwoPane } from "@/components";
import Cart from "@/components/partials/Cart";
import { useCart, useConfig, useData, useEffectEvent, useLang, useMount, useNavHelpers, usePaymentConfig, useRefCallback, useSession, useStyles, useSubmitPromise } from "@/hooks";
import { currencySymbol, formatAmount } from "@/libs/number-datetime";
import baseStyles, { arrayStyle } from "@/styles";
import Clipboard from '@react-native-clipboard/clipboard';
import { emptyObject, emptyString } from "javascript-common";
import React from "react";
import { ActivityIndicator, View } from "react-native";

export default function CheckoutPayment() {
    const lang = useLang();
    return <Content title={`${lang('Checkout', 1)} - ${lang('Payment')}`}>
        <TwoPane reverse
            left={<Box style={arrayStyle('gap', 'm0')}>
                <PaymentPanel />
            </Box>}
            right={<View style={baseStyles.m_8}>
                <Cart homeAfterClear showCheckoutButton={false} showClearButton={false} />
            </View>}
        />
    </Content>;
}

function getTimestamp(minutes: number) {
    return new Date().getTime() + 1000 * 60 * minutes;
}

function PaymentPanel() {
    const [$] = React.useState<{blSocket: WebSocket | null}>({blSocket: null});
    const cart = useCart();
    const config = useConfig();
    const [{paymentMessage}] = useData<{paymentMessage?: string}>(emptyObject);
    const lang = useLang();
    const nav = useNavHelpers();
    const paymentConfig = usePaymentConfig();
    const {
        blockonomicsParams: {address, expectedBtc, pendingOrderId: orderId, timestamp} = {
            address: '123456789012345678901234',
            expectedBtc: 0.00001,
            pendingOrderId: '123456789012345678901234',
            timestamp: 0,
        },
        customerFirstname,
        customerLastname,
        customerEmail,
    } = useSession();
    const styles = useStyles();
    const submit = useSubmitPromise();

    const [status, setStatus] = React.useState(0); //0: waiting payment, 1: payment detected, 2: payment timeout
    const [isTimerRunning, setTimerRunning] = React.useState(true);

    const onTimeout = React.useCallback(() => {
        if (status == 1) return;
        Notification.danger(lang('Payment expired'));
        $.blSocket?.close();
        $.blSocket = null;
        setStatus(2);
    }, [$, status]);

    useMount(() => {
        if (!$.blSocket) {
            $.blSocket = new WebSocket(
                paymentConfig.blockonomics.hostUrl.replace(/^https:/, 'wss:') + '/payment/' + address + '?timestamp=' + timestamp);
            $.blSocket.onmessage = (msg) => {
                if (status == 2) return;
                let data = JSON.parse(msg.data);
                if(data.status === 0 || data.status === 1 || data.status === 2) {
                    setTimerRunning(false);
                    setStatus(1);
                    Notification.success(lang('Payment detected'));
                    $.blSocket?.close();
                    $.blSocket = null;
                    
                    submit('/product/emptycart')
                    .then(() => {
                        nav.goto(`/payment/${orderId}`, true);
                    });
                }
            };
        }
    });

    return <>
        {paymentMessage && <Text style={styles.array('txt-danger', 'textCenter', 'para4')}>{paymentMessage}</Text>}
        <Text style={styles.array('textLarge', 'textBold', 'para4')}>{lang('Blockonomics payment details')}</Text>
        
        <Box style={styles.array('flexRow', 'm0')}>
            <Text style={styles.flex1}>{customerFirstname} {customerLastname} - {customerEmail}</Text>
        </Box>
        
        {cart.totalCartShipping > 0 &&
        <Box style={styles.array('flexRow', 'm0')}>
            <Text style={styles.flex3}>{cart.shippingMessage}</Text>
            <Text style={styles.array('flex3', 'textBold')}>
                {currencySymbol(config.currencySymbol)}{formatAmount(cart.totalCartShipping)}
            </Text>
        </Box>}

        <Box style={styles.array('flexRow', 'm0')}>
            <Text style={styles.flex3}>{lang('Send BTC amount')}</Text>
            <Text loadingAware style={styles.array('flex2', 'textBold')}>{expectedBtc}</Text>
            <Text
                loadingAware
                onPress={() => {
                    Clipboard.setString(expectedBtc + emptyString);
                    Notification.success(lang('Amount copied to clipboard'));
                }}
                style={styles.array('flex1', 'textRight', 'textLink')}
            >{lang('Copy')}</Text>
        </Box>
        
        <Box style={styles.m0}>
            <Text>{lang('Address')}:</Text>
            <Text loadingAware style={styles.textBold}>{address}</Text>
            <Text
                loadingAware
                onPress={() => {
                    Clipboard.setString(address);
                    Notification.success(lang('Address copied to clipboard'));
                }}
                style={styles.array('stretch', 'textRight', 'textLink')}
            >{lang('Copy')}</Text>
        </Box>

        <Box style={styles.array('contentCentered', 'm0')}>{
            status == 1 ? <>
                <Text>{' '}</Text>
                <Text>{lang('View')}{' '}
                    <Text
                        onPress={() => nav.goto(`/payment/${orderId}`, true)}
                        style={styles.array('textBold', 'textLink')}
                    >{lang('Order')}</Text>
                </Text>
                <Text>{' '}</Text>
            </> :

            status == 2 ? <>
                <Text style={styles.textBold}>{lang('Payment expired')}</Text>
                <Text>{' '}</Text>
                <Text>
                    <Text 
                        onPress={() => nav.goto('/checkout/payment', true)}
                        style={styles.array('textBold', 'textLink')}
                    >{lang('Tap here')}</Text>
                    {' '}{lang('to try again')}.
                </Text>
                <Text>{' '}</Text>
                <Text>{lang('If you already paid, your order will be processed automatically')}.</Text>
            </> :
            
            <>
                <Text>{lang('Waiting for payment')}</Text>
                <Text>
                    <Timer running={isTimerRunning} onTimeout={onTimeout} />{' '}
                    left
                </Text>
                <ActivityIndicator size="large" color="#00ff00" />
            </>
        }</Box>
    </>;
}

function Timer({
    onTimeout,
    running = true,
    timeout = 10,
}: {
    onTimeout?: () => void,
    running?: boolean,
    timeout?: number,
}) {
    const [$] = React.useState<{timerId: NodeJS.Timeout | null}>({timerId: null});
    const [endTimestamp, _setEndTimestamp] = React.useState(getTimestamp(timeout));
    const setEndTimestamp = useRefCallback((minutes: number) => _setEndTimestamp(getTimestamp(timeout)));
    const [timestamp, setTimestamp] = React.useState(0);

    const run = useEffectEvent(() => {
        if (!running) {
            stop();
            return;
        }

        if ($.timerId !== null) return;
        $.timerId = setInterval(() => {
            const currentTime = new Date().getTime();
            if (currentTime > endTimestamp) {
                stop();
                if (typeof(onTimeout) == 'function') onTimeout();
            }
            else {
                setTimestamp(currentTime);
            }
        }, 1000);
    });

    const stop = useEffectEvent(() => {
        if ($.timerId !== null) {
            clearInterval($.timerId);
            $.timerId = null;
        }
    });

    React.useEffect(run, [running]);

    React.useEffect(() => {
        setEndTimestamp(timeout);
    }, [timeout]);

    useMount(run);

    let distance = endTimestamp - timestamp;
    if (distance < 0) distance = 0;
    let oneMinute = 60 * 1000;
    let minuteFractions = distance % oneMinute;
    let seconds = Math.floor(minuteFractions / 1000);
    let minutes = (distance - minuteFractions) / oneMinute;
    return <Text loadingAware>{minutes}m {seconds}s</Text>;
}