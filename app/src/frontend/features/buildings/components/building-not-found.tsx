import React, { Fragment } from 'react';
import { Link } from 'react-router-dom';

import InfoBox from '../../../components/info-box';
import { useTranslation } from '../../../i18n';

interface BuildingNotFoundProps {
    mode: string;
}

const BuildingNotFound: React.FunctionComponent<BuildingNotFoundProps> = (props) => {
    const { t } = useTranslation();
    return (
        <Fragment>
            <InfoBox msg={t('buildings.notFound.message')} />
            <div className="buttons-container ml-3 mr-3">
                <Link to={`/${props.mode}/categories`} className="btn btn-secondary">
                    {t('buildings.notFound.backToCategories')}
                </Link>
            </div>
        </Fragment>
    );
};

export default BuildingNotFound;
