/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { Button, Text } from '@/components';
import { useEffectEvent, useLang, useRefCallback, useRefMemo, useStyles } from '@/hooks';
import { PaymentConfig } from '@/types';
import { type InputRef, type Rules, Validation } from '@react-input-validator/native';
import { required, rule } from '@react-input-validator/rules';
import { emptyString, noop } from 'javascript-common';
import React from 'react';
//eslint-disable-next-line import/namespace, import/no-named-as-default, import/no-named-as-default-member
import CreditCard, { type CCInstance, type CCProps } from 'rn-cc-input';

export type CCRef = {
    errMessage: string,
    input: CCInstance,
    readonly inputValue: NonNullable<CCInstance['value']>,
    invalidMessage: string,
    validator: InputRef | null,
};

const defaultInputInstance: CCInstance = {
    isValid: false,
    setValidationError: noop,
    value: {
        cardHolder: emptyString,
        cvc: emptyString,
        expired: {
            month: 0,
            year: 1
        },
        number: emptyString,
        postalCode: emptyString,
    },
};

export default function CreditCardPayment({
    onSubmit,
    paymentConfig,
    ...ccProps 
}: {
    onSubmit: (cc: CCRef) => void,
    paymentConfig: PaymentConfig,
} & CCProps) {
    const lang = useLang();
    const styles = useStyles();

    const {current: cc} = React.useRef<CCRef>({
        errMessage: emptyString,
        input: defaultInputInstance,
        get inputValue() {
            return this.input.value; //eslint-disable-line react/no-this-in-sfc
        },
        invalidMessage: 'Invalid Credit Card',
        validator: null,
    });
    cc.invalidMessage = lang('Invalid Credit Card'); //eslint-disable-line react-hooks/refs
    const inputRef = useRefCallback((comp: CCInstance | null) => {cc.input = comp ?? defaultInputInstance}),
          inputValue = useRefCallback(() => cc.input?.value),
          validatorRef = useRefCallback((comp: (InputRef | null)) => {cc.validator = comp}),
          validatorRef2 = useRefCallback(() => cc.validator ?? {clearValidation: noop}),
          processPayment = React.useCallback(() => {
            cc.errMessage = emptyString;
            let isValid = cc.validator?.validate();
            cc.input?.setValidationError(!isValid);
            if (!isValid) return;
            onSubmit(cc);
          }, [onSubmit]), //eslint-disable-line react-hooks/exhaustive-deps
          rules = useRefMemo<Rules>(() => [
            required,
            rule(() => {
                let status;
                if (!cc.input?.isValid) status = cc.invalidMessage;
                else if (!cc.errMessage) status = true;
                else status = cc.errMessage;
                return status;
            })
          ]);

    const updateLang = useEffectEvent(() => {
        if (typeof(cc.validator?.validate) == 'function' && !cc.validator.isValid) {
            cc.validator.validate();
        }
    });
    React.useEffect(() => {
        updateLang();
    }, [lang]);

    return <>
        <Text style={styles.para4}>{paymentConfig.description}</Text>
        <CreditCard {...ccProps}
            cardHolderText={lang('Card holder')}
            ifValidNumberNext={true}
            numberText={lang('Card number')}
            placeholderTextColorError={styles.get('txt-danger')}
            postalCodeText={lang('Post code')}
            ref={inputRef}
            style={styles.array('textInput', 'textInputHeight', 'para4')}
            styleError={styles.get('brd-danger')}
            validator={validatorRef2}
        />
        <Validation
            errorTextStyle={styles.para4}
            lang={lang}
            ref={validatorRef}
            rules={rules}
            value={inputValue}
        />
        <Button
            loadingAware
            onPress={processPayment}
            pressedStyle={styles.get('btn-success')}
            style={styles.array('btn-outline-success', 'start')}
            submittingAware
        >{lang(paymentConfig.buttonText || 'Process Payment')}</Button>
    </>;
}