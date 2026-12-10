import React from 'react';
import { NavLink } from 'react-router-dom';

import './category-link.css';
import { useTranslation } from '../../../i18n';

interface CategoryLinkProps {
    mode: 'view' | 'edit' | 'multi-edit';
    lokalizacja_id_budynku?: number;
    slug: string;
    title: string;
    help: string;
    inactive: boolean;
}

const CategoryLink: React.FC<CategoryLinkProps> = (props) => {
    const { t } = useTranslation();
    let categoryLink = `/${props.mode}/${props.slug}`;
    if (props.lokalizacja_id_budynku != undefined) categoryLink += `/${props.lokalizacja_id_budynku}`;

    let className = "category-title";

    return (
        <NavLink
            className={`category-link background-${props.slug}`}
            to={categoryLink}
            title={
                (props.inactive) ?
                    t('buildings.categories.comingSoonTitle')
                    : t('buildings.categories.viewEditTitle')
            }>
            <h3 className={className}>{props.title}</h3>
        </NavLink>
    );
};

export { CategoryLink };