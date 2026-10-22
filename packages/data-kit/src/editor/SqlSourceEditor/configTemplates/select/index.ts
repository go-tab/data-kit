import type { SqlSourceConfigTemplate } from '../types';
import basicSelectCode from './basic.jsonc?raw';
import compactSelectCode from './compact.jsonc?raw';

export const selectConfigTemplates: SqlSourceConfigTemplate[] = [
    {
        id: 'select-basic',
        title: '全局变量下拉框',
        description: '同时导出显示文本和编码值，适合工厂、部门等全局筛选。',
        recommended: true,
        code: basicSelectCode,
    },
    {
        id: 'select-compact',
        title: '只导出主键值',
        description: '适合只需要 material_code / supplier_code 这类主键的场景。',
        code: compactSelectCode,
    },
];
