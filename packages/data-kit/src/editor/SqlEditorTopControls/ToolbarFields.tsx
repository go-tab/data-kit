import { AutoComplete, Input, Select } from 'antd';
import React from 'react';
import { DescriptionField } from '../../description/SqlSourceDescription/DescriptionField';
import {
    controlWrapStyle,
    fieldExtraWideStyle,
    fieldStyle,
    fieldWideStyle,
    labelStyle,
} from './styles';
import type { SqlEditorSnippetOption } from './types';

interface ToolbarFieldsProps {
    availableTopicOptions: Array<{ label: string; value: number }>;
    description: string;
    handleMainTableSelect: (value: string) => Promise<void>;
    isZh: boolean;
    mainTable: string;
    mainTableOptions: SqlEditorSnippetOption[];
    readOnly: boolean;
    setDescription: (value: string) => void;
    setMainTable: (value: string) => void;
    setTopicId: (value?: number | null) => void;
    topicId?: number | null;
}

export const ToolbarFields: React.FC<ToolbarFieldsProps> = ({
    availableTopicOptions,
    description,
    handleMainTableSelect,
    isZh,
    mainTable,
    mainTableOptions,
    readOnly,
    setDescription,
    setMainTable,
    setTopicId,
    topicId,
}) => (
    <>
        <div style={fieldWideStyle}>
            <span style={labelStyle}>{isZh ? '页面主题' : 'Page Topic'}</span>
            <div style={controlWrapStyle}>
                <Select
                    allowClear
                    size="small"
                    disabled={readOnly}
                    showSearch
                    optionFilterProp="label"
                    value={topicId ?? undefined}
                    onChange={(value) => setTopicId(value ?? null)}
                    options={availableTopicOptions}
                    placeholder={isZh ? '编辑或下拉选择页面主题' : 'One topic per page'}
                />
            </div>
        </div>

        <div style={fieldStyle}>
            <span style={labelStyle}>{isZh ? '主要表' : 'Main Table'}</span>
            <div style={controlWrapStyle}>
                <AutoComplete
                    disabled={readOnly}
                    value={mainTable}
                    onChange={setMainTable}
                    onSelect={handleMainTableSelect}
                    options={mainTableOptions}
                    placeholder={isZh ? '支持编辑和下拉搜索' : 'Type or search main table'}
                >
                    <Input size="small" />
                </AutoComplete>
            </div>
        </div>

        <div style={fieldExtraWideStyle}>
            <span style={labelStyle}>{isZh ? '说明' : 'Description'}</span>
            <div style={controlWrapStyle}>
                <DescriptionField
                    value={description}
                    onChange={setDescription}
                    placeholder={isZh ? '点击编辑说明' : 'Click to edit description'}
                    readOnly={readOnly}
                />
            </div>
        </div>
    </>
);
