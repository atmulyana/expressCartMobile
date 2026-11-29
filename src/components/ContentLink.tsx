/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { useNavHelpers } from "@/hooks";
import { extractTextStyle } from "@/libs/style";
import baseStyles from "@/styles";
import type { LinkHref, ProcessProps } from "@/types";
import React from 'react';
import { type GestureResponderEvent, Pressable, type StyleProp, StyleSheet, type TextStyle, type ViewStyle } from "react-native";
import ProcessIndicator from "./ProcessIndicator";
import Text from "./Text";

const defaultStyles = StyleSheet.create({
    text: {
        alignSelf: 'center',
    },
    view: {
        flex: -1,
        padding: 0,
    }
});

const ContentLink = React.memo(function ContentLink({
    children,
    href,
    loadingAware,
    notMoreLoading,
    onPress,
    style,
    submittingAware,
    ...props
}: Omit<React.ComponentProps<typeof Pressable>, 'children' | 'style'> & {
    children: React.ReactNode,
    href: LinkHref,
    style?: StyleProp<TextStyle | ViewStyle>,
} & ProcessProps) {
    const isText = typeof(children) == 'string';
    const nav = useNavHelpers();
    
    const handlePress = (ev: GestureResponderEvent) => {
        let proceed: any = true;
        if (onPress) proceed = onPress(ev);
        if (proceed !== false) {
            if (href.trim() == '/') {
                if (!nav.isAtHome()) nav.goHome();
            }
            else {
                nav.goto(href);
            }
        }
    };

    const styles = React.useMemo(() => {
        const styles = extractTextStyle([
            defaultStyles.view,
            isText ? [defaultStyles.text, baseStyles.textLink] : null,
            style
        ]);
        if (isText) styles.text = [styles.view, styles.text] as any;
        return styles;
    }, [isText, style]);

    const link = isText 
        ? <Text onPress={handlePress} style={styles.text}>{children}</Text>
        : <Pressable {...props} onPress={handlePress} style={styles.view}>{children}</Pressable>;

    return <ProcessIndicator loadingAware={loadingAware} notMoreLoading={notMoreLoading} submittingAware={submittingAware}>
        {link}
    </ProcessIndicator>;
});
export default ContentLink;