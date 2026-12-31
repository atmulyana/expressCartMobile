/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { Button, Text } from '@/components';
import { useLang, useStyles, useSubmitPromise } from '@/hooks';
import { PaymentConfig } from '@/types';
import { str } from '@react-input-validator/native';
import React from 'react';
import Notification from '../../Notification';

export default function Blockonomics({paymentConfig}: {paymentConfig: PaymentConfig}) {
    const lang = useLang();
    const styles = useStyles();
    const submit = useSubmitPromise();

    const processPayment = React.useCallback(() => {
        submit('/blockonomics/checkout_action')
        .catch(err => {
            err.handled = true;
            Notification.danger(lang("Your payment has failed. Please try again or contact us."));
        });
    }, [lang, submit]);

    return <>
        <Text style={styles.para4}>{paymentConfig.description}</Text>
        <Button
            loadingAware
            onPress={processPayment}
            pressedStyle={styles.get('btn-success')}
            style={styles.array('btn-outline-success', 'start')}
            submittingAware
        >{str(lang('Pay with ${method}'), {method: 'Bitcoin'})}</Button>
    </>;
}