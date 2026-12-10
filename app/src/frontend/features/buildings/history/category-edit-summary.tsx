import React from 'react';
import { Link } from 'react-router-dom';

import './category-edit-summary.css';

import { categoriesConfig, Category } from '../../../config/categories-config';

import { FieldEditSummary } from './field-edit-summary';
import { useTranslation } from '../../../i18n';

interface CategoryEditSummaryProps {
    category: keyof typeof Category; // https://github.com/microsoft/TypeScript/issues/14106
    fields: {
        title: string;
        value: any;
        oldValue: any;
    }[];
    hyperlinkCategory: boolean;
    hyperlinkTemplate?: string;
}

const CategoryEditSummary: React.FunctionComponent<CategoryEditSummaryProps> = props => {
    const { t } = useTranslation();
    const {
        name: categoryName = t('buildings.history.unknownCategory'),
        slug: categorySlug = 'categories'
    } = categoriesConfig[props.category] ?? {};

    return (
        <div className='edit-history-category-summary'>
            <h3 className='edit-history-category-title'>
                {
                    props.hyperlinkCategory && props.hyperlinkTemplate != undefined ?
                        <Link to={props.hyperlinkTemplate.replace(/\$category/, categorySlug)}>{categoryName}</Link> :
                        categoryName
                }:
            </h3>
            <ul>
                {
                    props.fields.map(x =>
                        <li key={x.title}>
                            <FieldEditSummary title={x.title} value={x.value} oldValue={x.oldValue} />
                        </li>)
                }
            </ul>
        </div>
    );
};

export {
    CategoryEditSummary
};
