/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { useColors, useFormInputValue, useStyles } from '@/hooks';
import { extractTextStyle } from '@/libs/style';
import { InputProps, ProcessProps } from '@/types';
import React from 'react';
import {
    type StyleProp,
    StyleSheet,
    TextInput,
    type TextInputProps,
    type TextStyle,
    View,
    type ViewStyle,
} from 'react-native';
import ProcessIndicator from './ProcessIndicator';

export type DecorInputProps = Omit<TextInputProps, 'multiline' | 'value'> & {
    decorStyle?: StyleProp<ViewStyle>,
    Prefix?: Decor,
    Suffix?: Decor,
};

export type DecorProps = {
    decorStyle: ViewStyle,
    textStyle: TextStyle,
};

type Decor = React.ComponentType<DecorProps>;

const defaultStyles = StyleSheet.create({
    container: {
        overflow: 'hidden',
    },
    decorContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
});
const requiredStyles = StyleSheet.create({
    container: {
        alignItems: 'stretch',
        flexDirection: 'row',
        padding: 0,
        paddingBottom: 0,
        paddingEnd: 0,
        paddingHorizontal: 0,
        paddingLeft: 0,
        paddingRight: 0,
        paddingStart: 0,
        paddingTop: 0,
        paddingVertical: 0,
    },
    decorContainer: {
        flex: 0,
        maxWidth: '30%',
    },
    text: {
        flexBasis: '40%',
        flexGrow: 1,
        flexShrink: 1,
    },
});

export default function DecoratedTextInput({
    name,
    onChangeText,
    ref,
    value,
    ...props
}: DecorInputProps & Omit<InputProps<TextInput>, 'onValueChange'> & ProcessProps) {
    const [_value, _onChangeText, _ref] = useFormInputValue<TextInput>(name, value, onChangeText, ref);
    
    return <DecoratedTextInputStateless
        {...props}
        onChangeText={_onChangeText}
        ref={_ref}
        value={_value}
    />;
}

export function DecoratedTextInputStateless({
    decorStyle,
    loadingAware,
    notMoreLoading,
    onLayout,
    Prefix,
    style,
    submittingAware,
    Suffix,
    ...props
}: DecorInputProps & Pick<TextInputProps, 'onChangeText' | 'value'> & ProcessProps & React.RefAttributes<TextInput>) {
    //@ts-ignore: makes sure no `multiline`
    delete props.multiline;
    const colors = useColors();
    const noPrefix = !Prefix;
    const noSuffix = !Suffix;
    const styles = useStyles();
    const styleProps = React.useMemo(() => {
        const $tyle = extractTextStyle([defaultStyles.container, styles.textInput, styles.textInputHeight, style]);
        $tyle.view = Object.assign($tyle.view, requiredStyles.container);
        const decorContainer =  StyleSheet.flatten([
            defaultStyles.decorContainer,
            decorStyle,
            requiredStyles.decorContainer,
            noPrefix || noSuffix ? {maxWidth: '60%'} : null,
        ] as StyleProp<ViewStyle>);
        decorContainer.width ??= $tyle.view.height ?? styles.textInputHeight.height;
        if (!decorContainer.width) delete decorContainer.width;
        //decorContainer.height = stretch
        return {
            decorContainer,
            textInput: [$tyle.text, requiredStyles.text],
            ...$tyle,
        };
    }, [decorStyle, noPrefix, noSuffix, style, styles]);
    
    return <ProcessIndicator loadingAware={loadingAware} notMoreLoading={notMoreLoading} submittingAware={submittingAware}>
        <View style={styleProps.view} onLayout={onLayout}>
            {Prefix &&
                <View style={styleProps.decorContainer}>
                    <Prefix decorStyle={styleProps.decorContainer} textStyle={styleProps.text} />
                </View>
            }
            <TextInput
                placeholderTextColor={colors.disabled}
                {...props}
                style={styleProps.textInput}
            />
            {Suffix &&
                <View style={styleProps.decorContainer}>
                    <Suffix decorStyle={styleProps.decorContainer} textStyle={styleProps.text} />
                </View>
            }
        </View>
    </ProcessIndicator>;
}