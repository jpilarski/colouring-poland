import React from 'react';
import { Link } from 'react-router-dom';

import './building-edit-summary.css';

import { Category } from '../../../config/categories-config';
import { DataFieldDefinition, dataFields } from '../../../config/data-fields-config';
import { arrayToDictionary, parseDate } from '../../../helpers';
import { EditHistoryEntry } from '../../../models/edit-history-entry';

import { CategoryEditSummary } from './category-edit-summary';
import { useTranslation } from '../../../i18n';

interface BuildingEditLatestProps {
    historyEntry: EditHistoryEntry;
    showBuildingId?: boolean;
    hyperlinkCategories?: boolean;
}

function formatDate(dt: Date, lang: string) {
    return dt.toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function enrichHistoryEntries(forwardPatch: object, reversePatch: object) {
    return Object
        .entries(forwardPatch)
        .map(([key, value]) => {
            const {
                title = `Unknown field (${key})`,
                category = undefined
            } = dataFields[key] as DataFieldDefinition ?? {};

            return {
                title,
                category,
                value,
                oldValue: reversePatch && reversePatch[key]
            };
        });
}

const BuildingEditLatest: React.FunctionComponent<BuildingEditLatestProps> = ({
    historyEntry,
    showBuildingId = false,
    hyperlinkCategories = false
}) => {
    const { t, lang } = useTranslation();
    const entriesWithMetadata = enrichHistoryEntries(historyEntry.forward_patch, historyEntry.reverse_patch);
    const entriesByCategory = arrayToDictionary(entriesWithMetadata, x => x.category);

    const categoryHyperlinkTemplate = hyperlinkCategories && historyEntry.lokalizacja_id_budynku != undefined ?
        `/edit/$category/${historyEntry.lokalizacja_id_budynku}` :
        undefined;

    return (
        <h2 className="edit-history-timestamp">{t('buildings.history.lastEditedOn', { date: formatDate(parseDate(historyEntry.revision_timestamp), lang) })}</h2>
    );
};

export {
    BuildingEditLatest
};
