import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from '../../../i18n';

interface CopyControlProps {
    cat: string;
    data_string: string;
    copying: boolean;
    toggleCopying: () => void;
}

const CopyControl: React.FC<CopyControlProps> = props => {
    const { t } = useTranslation();
    return props.copying ? (
        <>
            <NavLink
                to={`/multi-edit/${props.cat}?data=${props.data_string}`}
                className="icon-button copy">
                {t('common.actions.copySelected')}
            </NavLink>
            <a
                className="icon-button copy"
                onClick={props.toggleCopying}>
                {t('common.actions.cancel')}
            </a>
        </>
    ) : (
        <a
            className="icon-button copy"
            onClick={props.toggleCopying}>
            {t('common.actions.copy')}
        </a>
    );
};

export {
    CopyControl
};
