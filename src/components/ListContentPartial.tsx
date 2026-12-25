/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { DataProviderPartial } from '@/hooks/contexts/data';
import { type VirtualizedListProps } from 'react-native';
import ListContent from './ListContent';

export default function ListContentPartial<T, P extends VirtualizedListProps<T> = VirtualizedListProps<T>>(
    props: React.ComponentProps<typeof ListContent<T, P>>
) {
    return <DataProviderPartial>
        {/*@ts-expect-error*/}
        <ListContent {...props} />
    </DataProviderPartial>
}