/**
 * https://github.com/atmulyana/expressCartMobile
 */

import {
    Box,
    Button,
    Content,
    ContentLink,
    Icon,
    Notification,
    Text,
    TwoPane,
} from "@/components";
import { type DecorProps, DecoratedTextInputStateless } from "@/components/DecoratedTextInput";
import Cart from "@/components/partials/Cart";
import * as payments from '@/components/partials/payments';
import ValidatedInput from "@/components/ValidatedInput";
import {
    useCart,
    useConfig,
    useData,
    useForm,
    useIsUnready,
    useLang,
    useNavHelpers,
    usePaymentConfig,
    useSession,
    useStyles,
    useSubmit
} from "@/hooks";
import { setCart } from "@/hooks/cart";
import { currencySymbol, formatAmount } from "@/libs/number-datetime";
import baseStyles from "@/styles";
import {
    HttpError,
    InputProps,
    PaymentConfig,
    TCart,
    ValidationValueRef,
} from "@/types";
import { required } from '@react-input-validator/rules';
import { emptyObject, emptyString, isPlainObject } from "javascript-common";
import React from 'react';
import {
    TextInput as RNTextInput,
    StyleProp,
    StyleSheet,
    TextStyle,
    View,
} from "react-native";

const payStyles = StyleSheet.create({
    discBtnApply: {
        borderRadius:0,
        borderRightWidth: 0,
        flex: 0,
        marginVertical: -1,
        zIndex: 1,
    },
    discBtnRemove: {
        borderBottomLeftRadius: 0,
        borderTopLeftRadius: 0,
        flex: 0,
        margin: -1,
        zIndex: 2,
    },
    discBtns : {
        flexDirection: 'row',
        overflow: 'visible',
        width: 'auto',
    },
    discBox: {
        overflow: 'visible',
    },
    flex2: {
        flex: 2,
    },
});

export default function CheckoutPayment() {
    const lang = useLang();
    return <Content title={`${lang('Checkout', 1)} - ${lang('Payment')}`}>
        <TwoPane reverse
            left={<PaymentPanel />}
            right={<View style={baseStyles.m_8}>
                <Cart homeAfterClear showCheckoutButton={false} showClearButton={false} />
            </View>}
        />
    </Content>;
}

async function updateCart({discount, ...cart}: {
    cartItemCount: number
    items: TCart['items'],
    discount?: string,
    orderComment?: string,
    shippingMessage: string,
    totalCartAmount: number,
    totalCartDiscount: number,
    totalCartItems: number,
    totalCartNetAmount: number,
    totalCartProducts: number,
    totalCartShipping: number,
}) {
    await setCart({
        ...cart,
        discountCode: discount ?? emptyString,
        shippingOptions: false,
    });
}

function DiscountForm() {
    const cart = useCart();
    const config = useConfig();
    const inpRef = React.useRef<ValidationValueRef<RNTextInput, string>>(null);
    const nav = useNavHelpers();
    const submit = useSubmit();

    const {onApplying, onRemoving} = React.useMemo(() => {
        function onError(err: HttpError) {
            const message = err.data?.messages?.discountCode ?? err.data?.message;
            if (message) {
                if (err.status == 400 && inpRef.current) inpRef.current.setErrorMessage(message);
                else Notification.danger(message);
            }
        }
        
        async function onSubmitted(data: any) {
            if (data?.message) Notification.success(data.message);
            if (isPlainObject(data?.cart) || data?.cart === null) await updateCart(data.cart);
            else nav.refresh();
            return true;
        }
        
        function onApplying() {
            if (!inpRef.current) return;
            inpRef.current.clearValidation();
            if (!inpRef.current.validate()) return;
            submit({
                message: null,
                onError,
                onSubmitted,
                postData: {
                    discountCode: inpRef.current.value,
                },
                url: '/checkout/adddiscountcode',
            });
        }

        function onRemoving() {
            if (!inpRef.current) return;
            inpRef.current.clearValidation();
            if (!cart.discountCode) {
                inpRef.current.value = emptyString;
                return;
            }
            submit({
                message: null,
                onError,
                onSubmitted,
                postData: emptyObject,
                url: '/checkout/removediscountcode',
            });
        }

        return {onApplying, onRemoving};
    }, [cart, nav, submit]);

    if (!config.modules.loaded.discount) return null;
    return <ValidatedInput
        Component={DiscountInput}
        name={true}
        onApplying={onApplying}
        onRemoving={onRemoving}
        ref={inpRef}
        rules={required}
        value={cart.discountCode}
    />;
}

function DiscountInput({
    onApplying,
    onRemoving,
    onValueChange,
    style,
    ...props
}: {
    onApplying?: () => void,
    onRemoving?: () => void,
    style?: StyleProp<TextStyle>,
} & InputProps<RNTextInput>) {
    const DiscountButtons = React.useMemo(() => {
        return function DiscountButtons({textStyle}: DecorProps) {
            const lang = useLang();
            const styles = useStyles();
            
            return <>
                <Button
                    onPress={onApplying}
                    pressedStyle={styles.get('btn-success')}
                    style={[textStyle, styles.get('btn-outline-success'), payStyles.discBtnApply]}
                >{lang('Apply')}</Button>
                <Button
                    onPress={onRemoving}
                    pressedStyle={styles.get('btn-danger')}
                    style={[textStyle, styles.get('btn-outline-danger'), payStyles.discBtnRemove]}
                >{(_, style) => (
                    <Icon name='x' size={18} style={style} />
                )}</Button>
            </>;
        }
    }, [onApplying, onRemoving]);

    const _style = React.useMemo(() => [style, payStyles.discBox], [style]);

    return <DecoratedTextInputStateless
        {...props}
        decorStyle={payStyles.discBtns}
        loadingAware
        onChangeText={onValueChange}
        style={_style}
        submittingAware
        Suffix={DiscountButtons}
    />;
}

function PaymentInfo() {
    const cart = useCart();
    const config = useConfig();
    const [data] = useData();
    const lang = useLang();
    const session = useSession();
    const styles = useStyles();

    return <>
        {data?.paymentMessage && <Text style={styles.array('txt-danger', 'textCenter', 'para4')}>{data.paymentMessage}</Text>}
        <Text style={styles.array('textLarge', 'textBold', 'para4')}>{lang('Customer details')}</Text>
                
        <Box style={styles.array('flexRow', 'm0')}>
            <Text style={styles.flex1}>{session.customerFirstname} {session.customerLastname} - {session.customerEmail}</Text>
            <ContentLink
                href='/checkout/information'
                loadingAware
                style={styles.textRight}
                submittingAware
            >{lang('Change')}</ContentLink>
        </Box>
                
        <Box style={styles.array('flexRow', 'm0')}>
            <Text style={payStyles.flex2}>{cart.shippingMessage}</Text>
            {cart.totalCartShipping > 0 &&
                <Text style={styles.flex1}>{currencySymbol(config.currencySymbol)}{formatAmount(cart.totalCartShipping)}</Text>}
            <ContentLink
                href='/checkout/shipping'
                loadingAware
                style={styles.textRight}
                submittingAware
            >{lang('Change')}</ContentLink>
        </Box>
    </>;
}

function PaymentMethods() {
    const config = useConfig();
    const paymentConfigs = usePaymentConfig();
    const session = useSession();
    const isDataUnready = useIsUnready();

    if (!session.customerPresent) return null;

    let gateways = config.paymentGateway;
    if (gateways.length < 1 && isDataUnready) gateways = ['unknown1', 'unknown2', 'unknown3'];

    const unknownPaymentConfig: PaymentConfig = {
        buttonText: 'Process Payment',
        description: 'Unknown Payment',
    };
    return <>{gateways.map(item => {
        let PaymentComponent = (payments as any)[item] as React.ComponentType<{paymentConfig: PaymentConfig}>;
        if (!PaymentComponent || !paymentConfigs[item]) {
            if (isDataUnready) PaymentComponent = PaymentMethodUnknown;
            else return null;
        }
        return <Box key={item} style={baseStyles.m0}>
            <PaymentComponent
                paymentConfig={paymentConfigs[item] ?? unknownPaymentConfig}
            />
        </Box>;
    })}</>;
}

function PaymentMethodUnknown({paymentConfig}: {paymentConfig: PaymentConfig}) {
    const styles = useStyles();
    return <>
        <Text loadingAware style={styles.para4} submittingAware>{paymentConfig.description}</Text>
        <Button
            loadingAware
            pressedStyle={styles.get('btn-success')}
            style={styles.array('btn-outline-success', 'start')}
            submittingAware
        >{paymentConfig.buttonText}</Button>
    </>;
}

function PaymentPanel() {
    const [Form] = useForm();

    return <Box style={baseStyles.m0}>
        <Form style={baseStyles.gap} validationProps={null}>
            <PaymentInfo />
            <DiscountForm />
            <PaymentMethods />
        </Form>
    </Box>;
}