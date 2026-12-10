import React from 'react';
import { NavLink } from 'react-router-dom';

import { EditIcon, ViewIcon } from '../../../components/icons';
import { Building } from '../../../models/building';
import { useTranslation } from '../../../i18n';

interface ViewEditControlProps {
    cat: string;
    mode: 'view' | 'edit';
    building: Building;
}

const ViewEditControl: React.FC<ViewEditControlProps> = props => {
    const { t } = useTranslation();
    return (props.mode === 'edit') ? (
        <NavLink
            className="icon-button view"
            title={t('buildings.dataContainer.viewDataTitle')}
            to={`/view/${props.cat}/${props.building.lokalizacja_id_budynku}`}>
            {t('common.actions.view')}
            <ViewIcon />
        </NavLink>
    ) : (
        <NavLink
            className="icon-button edit"
            title={t('buildings.dataContainer.editDataTitle')}
            to={`/edit/${props.cat}/${props.building.lokalizacja_id_budynku}`}>
            {t('common.actions.edit')}
            <EditIcon />
        </NavLink>
    );
};

export {
    ViewEditControl
};
