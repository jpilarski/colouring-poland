import path from 'path';
import { getDataExtractsDir } from '../config/runtimeConfig';

import {
    DataExtractRow,
    selectAllDataExtracts,
    selectDataExtractById
} from '../dataAccess/dataExtract';

export interface DataExtract {
    extract_id: number;
    extracted_on: Date;
    download_path: string;
}

export interface ExtractFileInfo {
    extract_id: number;
    fileName: string;
    filePath: string;
}

async function listDataExtracts(): Promise<DataExtract[] | undefined> {
    const extractRecords = await selectAllDataExtracts();
    if (!extractRecords) {
        return undefined;
    }
    return extractRecords.map(getDataExtractFromRow);
}

async function getDataExtractById(extractId: number): Promise<DataExtract | undefined> {
    const extractRecord = await selectDataExtractById(extractId);
    if (!extractRecord) {
        return undefined;
    }
    return getDataExtractFromRow(extractRecord);
}

function getDataExtractFromRow(er: DataExtractRow): DataExtract {
    return {
        extract_id: er.extract_id,
        extracted_on: er.extracted_on,
        download_path: getDownloadLinkForExtract(er)
    };
}

function getDownloadLinkForExtract(extract: DataExtractRow): string {
    return `/api/extracts/${extract.extract_id}/download`;
}

export function resolveSafeExtractFilePath(baseDir: string, rawExtractPath: string): { fileName: string; filePath: string } | undefined {
    if (typeof baseDir !== 'string' || baseDir.trim().length === 0) {
        return undefined;
    }
    const fileName = path.basename(rawExtractPath || '').trim();
    if (!fileName || fileName === '.' || fileName === '..') {
        return undefined;
    }
    const resolvedBase = path.resolve(baseDir);
    const resolvedFile = path.resolve(resolvedBase, fileName);
    if (resolvedFile !== resolvedBase && !resolvedFile.startsWith(resolvedBase + path.sep)) {
        return undefined;
    }
    return { fileName, filePath: resolvedFile };
}

async function getExtractFileInfo(extractId: number): Promise<ExtractFileInfo | undefined> {
    const baseDir = getDataExtractsDir();
    if (!baseDir) {
        return undefined;
    }
    const extractRecord = await selectDataExtractById(extractId);
    if (!extractRecord) {
        return undefined;
    }
    const resolved = resolveSafeExtractFilePath(baseDir, extractRecord.extract_path);
    if (!resolved) {
        return undefined;
    }
    return {
        extract_id: extractRecord.extract_id,
        fileName: resolved.fileName,
        filePath: resolved.filePath
    };
}

export {
    listDataExtracts,
    getDataExtractById,
    getExtractFileInfo
};
