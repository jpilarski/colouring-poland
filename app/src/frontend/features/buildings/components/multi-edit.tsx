import React from 'react';
import { Link } from 'react-router-dom';

import { useMultiEditData } from '../../../hooks/use-multi-edit-data';
import ErrorBox from '../../../components/error-box';
import InfoBox from '../../../components/info-box';
import { allFieldsConfig } from '../../../config/data-fields-config';

import DataEntry from '../inputs/data-entry';
import { categoriesConfig, Category } from '../../../config/categories-config';
import { useTranslation } from '../../../i18n';

export interface MultiEditStatus {
    type: 'info' | 'error';
    message: string;
}

interface MultiEditProps {
    category: string;
    status?: MultiEditStatus;
}

const MultiEdit: React.FC<MultiEditProps> = (props) => {
    const { t } = useTranslation();
    const [data, error] = useMultiEditData();
    const categoryName = categoriesConfig[props.category as Category]?.name ?? props.category;

    return (
        <section className='data-section'>
            <header className={`section-header view ${props.category} background-${props.category}`}>
                <h2 className="h2">{t('buildings.multiEdit.pasteTitle', { category: categoryName })}</h2>
            </header>
            <div className="section-body">
                <form>
                    {
                        error ?
                            <ErrorBox msg={error} /> :
                            <InfoBox msg={t('buildings.multiEdit.clickBuildingsHint')} />
                    }
                    {
                        props.status?.type === 'error' &&
                        <ErrorBox msg={props.status.message} />
                    }
                    {
                        props.status?.type === 'info' &&
                        <InfoBox msg={props.status.message} />
                    }
                    {
                        data &&
                        Object.keys(data).map((key => (
                            <DataEntry
                                key={key}
                                title={allFieldsConfig[key]?.title ?? t('buildings.multiEdit.unknownField', { key })}
                                slug={key}
                                disabled={true}
                                value={data[key]}
                            />
                        )))
                    }
                </form>
                <form className='buttons-container'>
                    <Link to={`/view/${props.category}`} className='btn btn-secondary'>{t('buildings.multiEdit.backToView')}</Link>
                    <Link to={`/edit/${props.category}`} className='btn btn-secondary'>{t('buildings.multiEdit.backToEdit')}</Link>
                </form>
            </div>
        </section>
    );
};

export default MultiEdit;
