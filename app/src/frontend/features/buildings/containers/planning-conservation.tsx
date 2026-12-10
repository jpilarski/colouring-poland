import React from 'react';
import withCopyEdit from '../components/data-container';
import { CategoryViewProps } from './category-view-props';
import { DataEntryGroup } from '../inputs/data-entry-group';
import VerifiedField from '../inputs/verified-field';

const PlanningContainer: React.FunctionComponent<CategoryViewProps> = (props) => {
    return (
        <>
            <DataEntryGroup name="Krajobraz" collapsed={false}>
                <VerifiedField slug="planowanie_typ_krajobrazu" control="select" categoryProps={props} disabled={true} />
                <VerifiedField slug="planowanie_krajobraz_priorytetowy" control="logical" categoryProps={props} disabled={true} />
            </DataEntryGroup>
        </>
    );
};

export default withCopyEdit(PlanningContainer);
