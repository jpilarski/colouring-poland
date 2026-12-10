import React from 'react';
import { useTranslation } from '../../../i18n';

interface FieldEditSummaryProps {
    title: string;
    value: any;
    oldValue: any;
}

function formatValue(value: any, yesLabel: string, noLabel: string) {
    if (typeof value === 'boolean') {
        return value ? yesLabel : noLabel;
    }
    if (Array.isArray(value)) {
        return value.map(v => `"${v}"`).join(', ');
    }
    return value;
}

function isComplex(x: any): boolean {
    return x != undefined && (Array.isArray(x) || typeof x === 'object');
}

const ObjectDiffSummary: React.FC<{ oldValue: any; newValue: any }> = ({ oldValue, newValue }) => {
    const { t } = useTranslation();
    return (
        <>
            <pre title={t('buildings.history.valueBefore')} className='edit-history-diff old'>{JSON.stringify(oldValue, null, 4)}</pre>
            <pre title={t('buildings.history.valueAfter')} className='edit-history-diff new'>{JSON.stringify(newValue, null, 4)}</pre>
        </>
    );
};

const SimpleSummary: React.FC<{ oldValue: any; newValue: any }> = (props) => {
    const { t } = useTranslation();
    const yesLabel = t('common.actions.yes');
    const noLabel = t('common.actions.no');
    return (
        <>
            <code title={t('buildings.history.valueBefore')} className='edit-history-diff old'>{formatValue(props.oldValue, yesLabel, noLabel)}</code>
            &nbsp;
            <code title={t('buildings.history.valueAfter')} className='edit-history-diff new'>{formatValue(props.newValue, yesLabel, noLabel)}</code>
        </>
    );
};

const FieldEditSummary: React.FunctionComponent<FieldEditSummaryProps> = props => (
    <>
        {props.title}:&nbsp;
        {
            (isComplex(props.oldValue) || isComplex(props.value)) ?
                <ObjectDiffSummary oldValue={props.oldValue} newValue={props.value} /> :
                <SimpleSummary oldValue={props.oldValue} newValue={props.value} />
        }
    </>
);

export {
    FieldEditSummary
};
