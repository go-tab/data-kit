// Shared selector helpers keep SqlSelect and SqlButtonSelect aligned on
// menu wording and managed-board-param ownership rules.
import { normalizeApiRoute } from '../../core/sqlSource';

export const resolveManagedParamKeys = (config?: Record<string, any>) =>
    (config?.exportFields || [])
        .map((fieldConfig: Record<string, any>) => String(fieldConfig?.variableName || '').trim())
        .filter(Boolean);

export const resolveManagedParamOwnerKey = (
    sqlBinding?: { apiRoute?: string },
    sourceDraft?: { apiRoute?: string; name?: string },
) => normalizeApiRoute(sqlBinding?.apiRoute || sourceDraft?.apiRoute || sourceDraft?.name);

export const buildSourceMenuItems = (isZh: boolean, refreshLabel: string, extraItems: Array<any> = []) => [
    {
        key: 'edit',
        label: isZh ? '查看数据' : 'View Data',
    },
    {
        key: 'refresh',
        label: refreshLabel,
    },
    ...extraItems,
];
