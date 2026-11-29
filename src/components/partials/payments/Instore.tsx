/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { Button, Text } from '@/components';
import { useLang, useNavHelpers, useStyles, useSubmitPromise } from '@/hooks';
import { PaymentConfig } from '@/types';
import React from 'react';
import Notification from '../../Notification';

export default function Instore({paymentConfig}: {paymentConfig: PaymentConfig}) {
    const lang = useLang();
    const nav = useNavHelpers();
    const styles = useStyles();
    const submit = useSubmitPromise();

    const processPayment = React.useCallback(() => {
        submit('/instore/checkout_action')
        .then(data => {
            nav.goto(`/payment/${data?.paymentId}`);
        })
        .catch(err => {
            err.handled = true;
            if (err?.data?.paymentId)
                nav.goto(`/payment/${err.data.paymentId}`);
            else {
                Notification.danger(lang("Your payment has failed. Please try again or contact us."));
            }
        });
    }, [lang, nav, submit]);

    return <>
        <Text style={styles.para4}>{paymentConfig.description}</Text>
        <Button
            loadingAware
            onPress={processPayment}
            pressedStyle={styles.get('btn-success')}
            style={styles.array('btn-outline-success', 'start')}
            submittingAware
        >{lang(paymentConfig.buttonText || 'Process Payment')}</Button>
    </>;
}