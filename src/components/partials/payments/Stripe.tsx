/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { useLang, useNavHelpers, useSubmitPromise } from '@/hooks';
import { PaymentConfig } from "@/types";
import { emptyString } from 'javascript-common';
import React from 'react';
import Notification from '../../Notification';
import CreditCardPayment, { type CCRef } from './CreditCardPayment';

export default function Stripe({paymentConfig}: {paymentConfig: PaymentConfig}) {
    const lang = useLang();
    const nav = useNavHelpers();
    const submit = useSubmitPromise();

    const handleSubmit = React.useCallback((cc: CCRef) => {
        const ccData = cc.inputValue;
        const postData = new URLSearchParams();
        postData.append('card[number]', ccData.number ?? emptyString);
        postData.append('card[exp_month]', ccData.expired.month.toString());
        postData.append('card[exp_year]', ccData.expired.year.toString());
        postData.append('card[cvc]', ccData.cvc ?? emptyString);
        postData.append('card[address_zip]', ccData.postalCode ?? emptyString);
        
        submit({
            httpHeaders: { Authorization: `Bearer ${paymentConfig.publicKey}` },
            message: lang('Payment in process'),
            postData,
            rejectIfHandled: true,
            url: 'https://api.stripe.com/v1/tokens', 
        })
        .then((token: {id: string}) => {
            submit({
                message: lang('Payment in process'),
                postData: {token: token.id},
                url: '/stripe/checkout_action',
            })
            .then(data => {
                /*if (data?.paymentId)*/ nav.goto(`/payment/${data?.paymentId}`);
            });
        })
        .catch(err => {
            if (err.status == 401) {
                Notification.danger(lang('Wrong public key'));
            }
            else if (err.status == 402) {
                cc.errMessage = err.data && err.data.error && err.data.error.message || lang('Invalid Credit Card');
                cc.validator?.validate();
            }
            else if (!err.handled) {
                Notification.danger(lang('Failed to complete transaction'));
            }
            err.handled = true;
        });
    }, [lang, nav, paymentConfig.publicKey, submit]);

    return <CreditCardPayment 
        onSubmit={handleSubmit}
        paymentConfig={paymentConfig}
        showPostalCode
    />;
}