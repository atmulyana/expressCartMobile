/**
 * https://github.com/atmulyana/expressCartMobile
 */
import {
    useEffectEvent,
    useIsPartial,
    useLoadData,
    useNavHelpers,
    useNoData,
    usePathname,
    useRefreshing,
    useStyles
} from "@/hooks";
import { setRefresher } from "@/hooks/navigation";
import lang from '@/libs/lang';
import { isUrlPath } from "@/libs/server";
import { relogin } from "@/libs/session";
import type { DataReadyCallback, DataSource, HttpReject, UrlPath } from '@/types';
import { useFocusEffect, useIsFocused, useNavigation } from "expo-router";
import { emptyObject, emptyString, isPlainObject, noop } from "javascript-common";
import React from 'react';
import { BackHandler, RefreshControl, ScrollView, type ScrollViewProps } from "react-native";
import { extRefCallback } from 'reactjs-common';
import Notification, { Duration } from "./Notification";

export type ContentRef = {
    loadData: () => Promise<any>,
};

/*** We do really need VirtualizedList (FlatList) inside ScrollView */
//LogBox.ignoreLogs(['VirtualizedLists should never be nested']); //NOT working
const _logError = console.error.bind(console);
console.error = (message, ...optinalParams) => {
    if (typeof(message) == 'string' && message.startsWith('VirtualizedLists should never be nested')) return; 
    _logError(message, ...optinalParams);
};

function BackHandlerHook() {
    const nav = useNavHelpers();

    useFocusEffect(React.useCallback(() => {
        let noBack = false;
        const onBackPress = () => {
            if (nav.canGoBack()) {
                noBack = false;
            }
            else if (!noBack) {
                Notification.warning(lang("Press 'Back' again to exit!"));
                noBack = true;
                setTimeout(() => noBack = false, Duration.short);
            }
            else {
                BackHandler.exitApp();
            }
            return noBack;
        };
    
        const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
        return () => subscription.remove();
    }, [nav]));

    return null;
}

export default function Content<P extends ScrollViewProps = ScrollViewProps>({
    authenticated = false,
    autoLoad = true,
    children,
    dataSource,
    contentContainerStyle,
    noData = false,
    onDataError,
    onDataReady = noop,
    ref,
    //@ts-expect-error
    Scroller = ScrollView,
    style,
    title,
    url,
    ...scrollerProps
}: {
    authenticated?: boolean,
    autoLoad?: boolean,
    children?: React.ReactNode,
    dataSource?: DataSource,
    noData?: boolean,
    onDataError?: HttpReject,
    onDataReady?: (data: any, silent?: boolean) => any,
    ref?: React.Ref<React.ComponentType<P> & ContentRef>,
    Scroller?: React.ComponentType<P>,
    title?: string | ((newTitle: string, data: any, url: UrlPath) => string),
    url?: UrlPath,
} & P) {
    const isFocused = useIsFocused();
    const nav = useNavHelpers();
    const navigation = useNavigation();
    const partial = useIsPartial();
    const path = usePathname();
    const styles = useStyles();
    const [isRefreshing, setRefreshing] = useRefreshing();
    const $data = React.useRef<{requested: boolean, content: any}>({requested: false, content: emptyObject});

    const setTitle = React.useCallback((newTitle?: string, data?: any) => {
        if (partial) return;
        newTitle = (typeof(title) == 'function')
            ? title(newTitle ?? emptyString, data, path)
            : (newTitle ?? emptyString);
        navigation.setOptions({title: newTitle});
    }, [partial, title, path, navigation]);
    const titleOnChange = useEffectEvent((newTitle?: string, data?: any) => {
        if (isFocused) setTitle(newTitle, data);
    });

    React.useEffect(() => {
        if (typeof(title) != 'function') titleOnChange(title);
        else if (path) titleOnChange($data.current.content?.title, $data.current.content);
    }, [title, path]);

    const dataReadyHandler: DataReadyCallback = React.useCallback(async (data, newUrl, session) => {
        if (!session?.customerPresent) { //not logged in
            if (await relogin()) { //succeeds to relogin
                if (authenticated) { //It must already be redirected to login form at server, so don't continue, just reload data instead
                    setTimeout(() => nav.refresh(), 10);
                    return false;
                }
                return true;
            }
            else if (authenticated) { //cannot (re)login but need to login
                nav.goto('/customer/login'); //show login form
                return false;
            }
        }
        if (newUrl && !partial) {
            nav.goto(newUrl, true);
            return false;
        }

        if (isPlainObject(data)) {
            $data.current.content = data;
            let {title: newTitle, ...data2} = data;
            setTitle(newTitle, data);
            data = data2;
        }

        return await onDataReady(data);
    }, [
        nav, partial, setTitle,
        authenticated, onDataReady
    ]);
    
    const urlOrData = url ?? dataSource ?? null;
    const isStaticData = urlOrData !== null && !isUrlPath(urlOrData);
    const _loadData = useLoadData(dataReadyHandler, urlOrData, onDataError);
    const _loadNoData = useNoData();
    const loadData = noData ? _loadNoData : _loadData;

    // useMount(() => {
    //     if (autoLoad && /*!noData &&*/ isFocused) loadData();
    // });

    const load = useEffectEvent(() => {
        if (isFocused) {
            if (!partial) setRefresher(noData ? null : loadData);
            if (autoLoad /*&& !noData*/) {
                $data.current.requested = true;
                loadData();
            }
        }
    });
    React.useEffect(() => {
        if ($data.current.requested) load();
    }, [loadData])
    React.useEffect(() => {
        if (!$data.current.requested) load();
    }, [isFocused]);

    const styleProps = React.useMemo(() => {
        return {
            style: [
                styles.scrollView,
                style,
            ],
            contentContainerStyle: [
                styles.p8,
                contentContainerStyle,
            ],
        } as P;
    }, [contentContainerStyle, style, styles]);

    const refCallback = React.useMemo(() =>
        extRefCallback<React.ComponentType<P>, ContentRef>(
            ref,
            {loadData},
        ),
        [ref, loadData]
    );

    return <>
        <BackHandlerHook />
        {/* <Stack.Screen
            dangerouslySingular={() => path}
            options={{
                title: typeof(title) == 'string' ? title : emptyString,
            }}
        /> */}
        <Scroller 
            contentInsetAdjustmentBehavior="automatic"
            nestedScrollEnabled={true}
            ref={refCallback}
            refreshControl={noData || isStaticData ? null : (
                <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => {
                        setRefreshing(true);
                        loadData().finally(() => {
                            setRefreshing(false);
                        });
                    }}
                />
            )}
            removeClippedSubviews={false}
            {...scrollerProps}
            {...styleProps}
        >
            {children}
        </Scroller>
    </>;
}