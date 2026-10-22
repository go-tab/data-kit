const LEGACY_EMPTY_RESULT_TEXT = '无数据接入';

export const resolveTableEmptyText = ({
    emptyText,
    hasConfiguredSource,
    noDataText,
    noDatasourceText,
}: {
    emptyText?: string;
    hasConfiguredSource: boolean;
    noDataText: string;
    noDatasourceText: string;
}) => {
    if (!hasConfiguredSource) {
        return noDatasourceText;
    }

    if (!emptyText || emptyText === LEGACY_EMPTY_RESULT_TEXT) {
        return noDataText;
    }

    return emptyText;
};
