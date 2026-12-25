/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { useData, useLoadMoreData, useRefreshing } from '@/hooks';
import styles, { arrayStyle } from '@/styles';
import type { DataSource, GetNextDataUrl, MergeData, NotFunc } from '@/types';
import { emptyArray, noop } from 'javascript-common';
import React from 'react';
import { FlatList, type StyleProp, type ViewStyle, type VirtualizedListProps } from 'react-native';
import { extRefCallback } from 'reactjs-common';
import Content, { type ContentRef } from "./Content";
import Text from './Text';

type ListRef = {
    loadMoreData: () => Promise<any>,
};

export type ListContentRef<
    T = any,
    P extends VirtualizedListProps<T> = VirtualizedListProps<T>
> = React.ComponentType<P> & ContentRef & ListRef;

export default function ListContent<T, P extends VirtualizedListProps<T> = VirtualizedListProps<T>>({
    dataSource,
    dataDefault = dataSource,
    ListEmptyComponent,
    ListFooterComponentStyle = arrayStyle('pb8', 'transparent'),
    ListFooterComponentStyleLoading = styles.pb8,
    mergeData = defaultMergeData,
    nextUrlOrData,
    ref,
    //@ts-expect-error
    Scroller = FlatList,
    ...props
}: Omit<React.ComponentProps<typeof Content<P>>, 'children' | 'data' | 'ref'> & {
    dataDefault?: DataSource,
    ListFooterComponentStyleLoading?: StyleProp<ViewStyle>,
    mergeData?: MergeData<DataSource>,
    nextUrlOrData?: NotFunc<DataSource> | GetNextDataUrl,
    ref?: React.Ref<ListContentRef<T, P>>,
}) {
    //const partial = useIsPartial();
    let [data, isLoading, pageUrl, isDataUnset] = useData(dataDefault);
    // if (partial) {
    //     data = dataSource;
    // }
    const loadMoreData = useLoadMoreData(nextUrlOrData, mergeData);
    const [isRefreshing] = useRefreshing();

    const refCallback = React.useMemo(() =>
        extRefCallback<React.ComponentType<P> & ContentRef, ListRef>(
            ref,
            {
                loadMoreData: nextUrlOrData === undefined ? noop : loadMoreData,
            },
        ),
        [ref, loadMoreData, nextUrlOrData]
    );

    return <Content
        contentContainerStyle={styles.list}
        extraData={pageUrl ?? data}
        keyExtractor={keyExtractor}
        ListFooterComponent={DefaultListFooterComponent}
        onEndReached={nextUrlOrData === undefined ? null : loadMoreData}
        onEndReachedThreshold={0.1}
        
        {...(props as P)}
        
        data={
            Array.isArray(data?.results) ? data.results : 
            Array.isArray(data) ? data :
            Array.isArray(dataSource) ? dataSource :
            (data ?? dataSource ?? emptyArray)
        }
        dataSource={dataSource}
        ListEmptyComponent={isLoading || isDataUnset ? null : ListEmptyComponent}
        ListFooterComponentStyle={
            isLoading && (!isRefreshing || isDataUnset)
                ? ListFooterComponentStyleLoading
                : ListFooterComponentStyle
        }
        ref={refCallback}
        Scroller={Scroller as React.ComponentType<P>}
    />;
}

const DefaultListFooterComponent = <Text loadingAware style={styles.stretch}>Loading more...</Text>;

function defaultMergeData(newData: any, oldData: any): [any, boolean, boolean] {
    let results = newData?.results;
    let isNext = false;
    if (Array.isArray(results)) {
        isNext = results.length > 0;
        if (Array.isArray(oldData?.results)) results = oldData.results.concat(results);
    }
    newData = Object.assign({}, oldData, newData, {results});
    return [
        newData,
        isNext,
        !isNext /* if no more data (empty list) then page url should not change */
    ];
}

function keyExtractor(_: any, idx: number) {
    return idx;
}