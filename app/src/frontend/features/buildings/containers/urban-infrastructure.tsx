import React, { Fragment } from 'react';
import { CategoryViewProps } from './category-view-props';
import withCopyEdit from '../components/data-container';
import InfoBox from '../../../components/info-box';
import { useTranslation } from '../../../i18n';

const UrbanInfrastructureView: React.FunctionComponent<CategoryViewProps> = (props) => {
    const { t } = useTranslation();
    return (
        <Fragment>
            <InfoBox>{t('buildings.categories.inactiveNotice')}</InfoBox>
        </Fragment>
    );
};
const UrbanInfrastructureContainer = withCopyEdit(UrbanInfrastructureView);

export default UrbanInfrastructureContainer;
