/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { errorHandler, showResponseMessage } from '@/libs/notification';
import { callServer, decomposeData, isUrlPath } from '@/libs/server';
import type {
    DataReadyCallback,
    DataUrl,
    GetNextDataUrl,
    HookListener,
    HttpError,
    HttpReject,
    MergeData,
    NotFunc,
    UrlPath
} from '@/types';
import { isPlainObject, noop } from 'javascript-common';
import React from 'react';
import { setCart } from '../cart';
import { setConfig } from '../config';
import { setMenu } from '../menu';
import navHelpers, { usePathname } from '../navigation';
import { setPaymentConfig } from '../paymentConfig';
import { useRefMemo } from '../react';
import { setSession } from '../session';

type NextDataUrl = (prevUrl?: DataUrl) => UrlPath;
type Loading = boolean | 1;

type Data = Readonly<{
    readonly isLoading: Loading,
    readonly isNoMore: boolean,
    readonly isUninitialized: boolean, 
    isUnready: () => Loading,
    load: (
        urlOrData: any,
        onDataReady: DataReadyCallback,
        onError: HttpReject,
    ) => Promise<any>,
    loadMore: <T>(
        nextUrlOrData: NotFunc<T> | NextDataUrl,
        mergeData: MergeData<T>
    ) => Promise<any>,
    setLoading: (isLoading: Loading) => void,
    snapshot: () => [any, Loading, DataUrl],
    subscribe: (listener: HookListener) => (() => void),
}>;
const defaultSnapshot: ReturnType<Data['snapshot']> = [null, false, null];
const defaultData: Data = {
    get isLoading() {
        return false;
    },
    get isNoMore() {
        return false;
    },
    get isUninitialized() {
        return false;
    },
    isUnready() {
        return false;
    },
    load: noop,
    loadMore: noop,
    setLoading: noop,
    snapshot() {
        return defaultSnapshot;
    },
    subscribe: noop,
};

const DataContext = React.createContext<Data>(defaultData);
const DataContextPartial = React.createContext<Data | null>(null);
const isFalse = () => false;
const noData = Symbol('no-data');
const uninitialized = Symbol('uninitialized-data');
const uninitializedFailed = Symbol('uninitialized-failed-data');

function createData(): Data {
    let _data: any = uninitialized;
    let _isLoading: Loading = false;
    let _isNoMore = false;
    let _url: DataUrl;
    let _snapshot = [_data, _isLoading, _url] as [any, Loading, DataUrl];
    const listeners = new Set<HookListener>();
    
    function emitChangeEvent(newData: any, newLoading: Loading, newUrl: typeof _url) {
        if (!Object.is(newData, _data) || !Object.is(newLoading, _isLoading) || !Object.is(newUrl, _url)) {
            _data = newData;
            _isLoading = newLoading;
            _url = newUrl;
            _snapshot = [_data, _isLoading, _url];
            for (let listener of listeners) listener();
        }
    }

    return {
        get isLoading() {
            return _isLoading;
        },
        get isNoMore() {
            return _isNoMore;
        },
        get isUninitialized() {
            return _data === uninitialized || _data === uninitializedFailed;
        },
        isUnready() {
            return _isLoading || _data === uninitialized || _data === uninitializedFailed;
        },
        
        async load(
            urlOrData: any,
            onDataReady: DataReadyCallback,
            onError: HttpReject,
        ) {
            _isNoMore = false;

            if (urlOrData === noData) {
                emitChangeEvent(noData, false, undefined);
                return;
            }

            const isNotFound = urlOrData == '/+not-found';
            const isUrl = isUrlPath(urlOrData);
            let newUrl = _url;
            let newData = _data;
            if (isNotFound) {
                emitChangeEvent(noData, false, newUrl);
            }
            else {
                emitChangeEvent(_data, true, _url);
            }
            
            const promise =
                isNotFound ? Promise.reject({handled: true, status: 404}) :
                isUrl ? callServer(urlOrData as UrlPath) :
                //urlOrData instanceof Promise ? urlOrData :
                    Promise.resolve(urlOrData); 
            return await promise
            .then(async data => {
                newUrl = isUrl ? (urlOrData as UrlPath) : null;
                const $ = decomposeData(data);
                if ($ === false) {
                    newData = data;
                    return null;
                }
                
                newData = $.data;
                const r = await onDataReady($.data, $.newUrl, $.session);
                if (r === false) {
                    throw {status:-1, handled: true} as HttpError;
                }
           
                if (isUrl) {
                    if (isPlainObject($.config)) await setConfig($.config);
                    if (isPlainObject($.paymentConfig)) await setPaymentConfig($.paymentConfig);
                    if (isPlainObject($.menu) && Array.isArray($.menu.items)) await setMenu($.menu.items);
                    if (r !== true) await setSession($.session);
                    await setCart($.cart);
                }

                return {
                    message: $.message,
                    messageType: $.messageType,
                };
            })
            .then(
                showResponseMessage,
                err => {
                    if (isNotFound) newData = noData;
                    else if (_data === uninitialized) newData = uninitializedFailed;
                    throw err;
                } 
            )
            .finally(() => {
                emitChangeEvent(newData, false, newUrl);
            })
            .catch((err: HttpError) => {
                if (err.status == 404 && !isNotFound) {
                    err.handled = true;
                    navHelpers.notFound();
                }
                else { 
                    onError(err);
                    throw err;
                }
            })
            .catch(errorHandler);
        },

        async loadMore<T>(nextUrlOrData: NotFunc<T> | NextDataUrl, mergeData: MergeData<T>) {
            emitChangeEvent(_data, 1, _url);

            let promise: Promise<T>;
            let newUrl: DataUrl;
            let newData: any;
            if (typeof(nextUrlOrData) == 'function') {
                newUrl = (nextUrlOrData as NextDataUrl)(_url);
                promise = callServer(newUrl);
            }
            else {
                newUrl = null;
                promise = Promise.resolve(nextUrlOrData);
            }
            promise
                .then(async (data) => {
                    let isNext = true, isRevertUrl = false;
                    [newData, isNext, isRevertUrl] = await mergeData(data, _data);
                    if (!isNext) {
                        _isNoMore = true;
                        if (newUrl && isRevertUrl) newUrl = _url;
                    }
                })
                .catch(err => {
                    newData = _data;
                    newUrl = _url;
                    throw err;
                })
                .finally(() => {
                    emitChangeEvent(newData, false, newUrl);
                });
        },
        
        setLoading(isLoading: Loading) {
            emitChangeEvent(_data, isLoading, _url);
        },

        snapshot() {
            return _snapshot;
        },
        
        subscribe(listener: HookListener) {
            if (!listeners.has(listener)) listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}

function DataObjectProvider({children}: {children: React.ReactNode}) {
    const state = useRefMemo(createData);
    return <DataContext.Provider value={state}>
        {children}
    </DataContext.Provider>;
}

function DataObjectProviderPartial({children}: {children: React.ReactNode}) {
    const state = useRefMemo(createData);
    return <DataContextPartial.Provider value={state}>
        {children}
    </DataContextPartial.Provider>;
}

export function DataProvider({children}: {children: React.ReactNode}) {
    return <RefreshProvider>
        <DataObjectProvider>
            {children}
        </DataObjectProvider>
    </RefreshProvider>;
}

export function DataProviderPartial({children}: {children: React.ReactNode}) {
    return <RefreshProvider Context={RefreshContextPartial}>
        <DataObjectProviderPartial>
            {children}
        </DataObjectProviderPartial>
    </RefreshProvider>;
}

type RefreshState = [
    boolean,
    (refreshing: boolean | ((r: boolean) => boolean)) => void,
];
const RefreshContext = React.createContext<RefreshState>([false, noop]);
const RefreshContextPartial = React.createContext<RefreshState>([false, noop]);

function RefreshProvider({
    children,
    Context = RefreshContext,
}: {
    children: React.ReactNode,
    Context?: React.Context<RefreshState>,
}) {
    let setState: (
        state: RefreshState | ((s: RefreshState) => RefreshState)
    ) => void;
    let state: RefreshState;
    [state, setState] = React.useState<RefreshState>([
        false,
        r => {
            setState(state => {
                if (typeof(r) == 'function') r = r(state[0]);
                return r == state[0]
                    ? state
                    : [r, state[1]];
            });
        }
    ]);
    return <Context.Provider value={state}>
        {children}
    </Context.Provider>;
}

export function useData<T = any>(initData?: T, failedData?: T, usePartial = true) {
    let ctx = React.useContext(DataContext);
    const ctxPart = React.useContext(DataContextPartial);
    if (ctxPart && usePartial) ctx = ctxPart;
    let data = [...React.useSyncExternalStore(ctx.subscribe, ctx.snapshot), false];
    if (data[0] === uninitialized) data = [initData, data[1], data[2], true];
    else if (data[0] === uninitializedFailed) data = [
        failedData === undefined || data[1] === true ? initData : failedData,
        data[1],
        data[2],
        true
    ];
    return data as [T, Loading, DataUrl, boolean];
}

export function useIsPartial() {
    const ctxPart = React.useContext(DataContextPartial);
    return ctxPart != null;
}

export function useIsUnready(notMore?: boolean, usePartial = true) {
    const ctx = React.useContext(DataContext);
    const ctxPart = React.useContext(DataContextPartial);
    let loading = React.useSyncExternalStore(ctx.subscribe, ctx.isUnready);
    const loadingPart = React.useSyncExternalStore(ctxPart?.subscribe ?? noop, ctxPart?.isUnready ?? isFalse);
    if (usePartial) {
        loading = loading === 1 || loadingPart === 1 ? 1 : (loading || loadingPart);
    }
    if (notMore) return loading !== 1 && !!loading;
    return !!loading;
}

export function useIsUnreadyPartial(notMore?: boolean) {
    const ctxPart = React.useContext(DataContextPartial);
    const loading = React.useSyncExternalStore(ctxPart?.subscribe ?? noop, ctxPart?.isUnready ?? isFalse);
    if (notMore) return loading !== 1 && !!loading;
    return !!loading;
}

export function useLoadData(
    callback: DataReadyCallback = noop,
    urlOrData: any = null,
    errorCallback: HttpReject = noop,
) {
    let ctx = React.useContext(DataContext);
    const ctxPart = React.useContext(DataContextPartial);
    if (ctxPart) ctx = ctxPart;
    const path = usePathname();
    urlOrData ??= path;
    return React.useCallback(async () => {
        return await ctx.load(urlOrData, callback, errorCallback);
    }, [ctx, urlOrData, callback, errorCallback]);
}

function _mergeData<T>(newData: T) {
    return [newData, false, false] as [T, boolean, boolean];
}
export function useLoadMoreData<T>(
    nextUrlOrData: NotFunc<T> | GetNextDataUrl = noop,
    mergeData: MergeData<T> = _mergeData<T>,
) {
    let ctx = React.useContext(DataContext);
    const ctxPart = React.useContext(DataContextPartial);
    if (ctxPart) ctx = ctxPart;
    const path = usePathname();
    return React.useCallback(async () => {
        if (
            ctx.isLoading //prevent double invocation of `loadMore` (which will use the same URL)
            ||
            ctx.isUninitialized //`load` is not yet invoked to initiate data. When the list is not loaded
                //yet (still empty), `List` component may think to to invoke `loadMore` because the
                //position is at the end of the list.
            ||
            ctx.isNoMore //prevent repetitive invocation without more data returned. It usually happens
                //when the position is at the end of the list. Must re-invoke `load` to reset it
                //(by refreshing the list)
        ) return false;
        
        let _nextUrlOrData: NotFunc<T> | NextDataUrl;
        if (typeof(nextUrlOrData) == 'function') {
            _nextUrlOrData = (prevUrl?: DataUrl) => (nextUrlOrData as GetNextDataUrl)(prevUrl) ?? path;
        }
        else {
            _nextUrlOrData = nextUrlOrData;
        }
        return await ctx.loadMore(_nextUrlOrData, mergeData);
    }, [ctx, mergeData, nextUrlOrData, path]);
}

export function useNoData() {
    let ctx = React.useContext(DataContext);
    const ctxPart = React.useContext(DataContextPartial);
    if (ctxPart) ctx = ctxPart;
    return React.useCallback(async () => {
        return await ctx.load(noData, noop, noop);
    }, [ctx]);
}

export function useRefreshing(usePartial = true) {
    const ctx: RefreshState = [...React.useContext(RefreshContext)];
    const ctxPart = React.useContext(RefreshContextPartial);
    if (ctxPart[1] !== noop && usePartial) {
        ctx[0] ||= ctxPart[0];
        ctx[1] = ctxPart[1];
    }
    return ctx;
}

export function useSetLoading(usePartial = true) {
    let fn = React.useContext(DataContext).setLoading;
    const ctxPart = React.useContext(DataContextPartial);
    if (ctxPart && usePartial) fn = ctxPart.setLoading;
    return fn;
}