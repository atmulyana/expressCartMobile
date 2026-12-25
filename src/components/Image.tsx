/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { serverUrl } from '@/libs/server';
import type { ProcessProps, UrlPath } from '@/types';
import type { Image as ImageInstance, ImageProps } from 'react-native';
import FlexImage, { NoImage } from 'rn-flex-image';
import ProcessIndicator from './ProcessIndicator';

export const imagePlaceholder = NoImage;

export default function Image({
    loadingAware,
    notMoreLoading,
    partial,
    ref,
    submittingAware,
    source,
    uri,
    ...props
}: ImageProps
& ProcessProps 
& {
    ref?: React.Ref<ImageInstance>,
    uri?: UrlPath,
}) {
    return <ProcessIndicator {...{loadingAware, notMoreLoading, partial, submittingAware}}>
        <FlexImage
            {...props}
            ref={ref}
            source={
                uri ? {uri: serverUrl(uri)} : source
            }
        />
   </ProcessIndicator>;
} 