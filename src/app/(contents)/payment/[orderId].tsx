/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { Button, Content, Text } from "@/components";
import { useConfig, useData, useLang, useNavHelpers, usePaymentConfig, useStyles } from "@/hooks";
import { Order } from "@/types";
import { emptyObject, emptyString } from "javascript-common";

export default function PaymentComplete() {
    const config = useConfig();
    const [{result}] = useData<{result: Order}>({result: {
        _id: '123456789012345678901234',
        orderPaymentId: 'payment-unknown-id',
        orderPaymentGateway: emptyString,
        orderTotal: 0,
        orderShipping: 0,
        orderItemCount: 0,
        orderProductCount: 0,
        orderEmail: emptyString,
        orderStatus: 'Pending',
        orderDate: new Date(),
        orderProducts: emptyObject,
        orderType: 'Single',
    }});
    const lang = useLang();
    const nav = useNavHelpers();
    const paymentConfigs = usePaymentConfig();
    const styles = useStyles();

    const status = result.orderStatus;
    let message = emptyString,
        color: 'success' | 'warning' | 'danger' = 'success';
    switch(status) {
        case 'Paid':
            message = lang('Your payment has been successfully processed.');
            break;
        case 'Pending':
            if(
                (
                    (config.paymentGateway as any) == 'instore'
                    || Array.isArray(config.paymentGateway) && config.paymentGateway.includes('instore')
                )
                && paymentConfigs && paymentConfigs.instore && result.orderPaymentGateway == 'Instore'
            ) {
                message = paymentConfigs.instore.resultMessage;
            }
            else {
                message = lang('The payment for this order is pending. We will be in contact shortly.');
            }
            color = 'warning';
            break;
        default:
            message = lang('Your payment has failed. Please try again or contact us.');
            color = 'danger';
    }

    return <Content>
        <Text loadingAware style={styles.array(`txt-${color}`, 'textLarge', 'center', 'para4')}>{message}</Text>
        <Text style={styles.center}>
            <Text style={styles.textBold}>{lang('Order ID')}:</Text>{' '}
            <Text loadingAware>{result._id}</Text>
        </Text>
        <Text style={styles.array('center', 'para4')}>
            <Text style={styles.textBold}>{lang('Payment ID')}:</Text>{' '}
            <Text loadingAware>{result.orderPaymentId}</Text>
        </Text>
        {(status == 'Paid' || status == 'Pending') && <Text
            loadingAware
            style={styles.array('txt-warningText', 'center', 'textBold', 'para4')}
        >
            {lang('Please retain the details above as a reference of payment')}
        </Text>}
        <Button
            onPress={() => nav.goHome()}
            pressedStyle={styles.get('btn-neutral')}
            style={styles.array('btn-outline-neutral', 'center')}
        >{lang('Go Home')}</Button>
    </Content>;
}