import type { SqlSourceColumnConfig, SqlSourceConfigData, SqlSourceKind } from '../../../core/sqlSource';

import { buildIndicatorConfigText } from './builders/indicator';
import { buildRichChartConfigText } from './builders/chart';
import { buildTableConfigText } from './builders/table';
import { buildSelectConfigText } from './builders/select';

export { hasMeaningfulConfig } from './utils';

export interface BuildDefaultConfigTextOptions {
    config?: SqlSourceConfigData;
    kind: SqlSourceKind;
    /** 数据源标识（apiRoute 优先，name 兜底），用于推导导出变量的数据集前缀 */
    sourceKey?: string;
    tableColumns?: SqlSourceColumnConfig[];
}

export const buildDefaultConfigText = ({ config, kind, sourceKey, tableColumns }: BuildDefaultConfigTextOptions) => {
    if (kind === 'indicator') {
        return buildIndicatorConfigText(config);
    }

    if (kind === 'chart') {
        return buildRichChartConfigText(config);
    }

    if (kind === 'table') {
        return buildTableConfigText(config, tableColumns, sourceKey);
    }

    return buildSelectConfigText(config);
};
