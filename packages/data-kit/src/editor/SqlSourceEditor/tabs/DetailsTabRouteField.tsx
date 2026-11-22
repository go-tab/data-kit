import { InfoCircleOutlined } from '@ant-design/icons';
import { AutoComplete, theme, Tooltip, Typography } from 'antd';
import React from 'react';
import type { SqlEditorSnippetOption } from '../../SqlEditorTopControls/types';

interface DetailsRouteFieldProps {
    apiRoute: string;
    disabled: boolean;
    isZh: boolean;
    /** 完整接口地址（固定前缀 + 路由标识），展示与复制用 */
    routePreview: string;
    routeHint: string;
    routeOptions: SqlEditorSnippetOption[];
    /** 接口固定前缀（apiBase + /data/）：只展示，不随数据源一起保存 */
    routePrefix: string;
    setApiRoute: (value: string) => void;
    onRouteSelect: (value: string, option: SqlEditorSnippetOption) => void;
}

/**
 * API 路由输入区：把「不可编辑的固定前缀」和「可编辑的路由标识」同框展示，
 * 避免用户只看到 rd1023/kpi 却不知道真实接口是 <apiBase>/data/rd1023/kpi。
 */
export const DetailsRouteField: React.FC<DetailsRouteFieldProps> = ({
    apiRoute,
    disabled,
    isZh,
    routePreview,
    routeHint,
    routeOptions,
    routePrefix,
    setApiRoute,
    onRouteSelect,
}) => {
    const { token } = theme.useToken();
    const prefixNode = routePrefix ? (
        <Tooltip mouseEnterDelay={0.3} title={isZh ? '接口固定前缀，不可编辑' : 'Fixed endpoint prefix, read-only'}>
            <span
                style={{
                    fontFamily: token.fontFamilyCode,
                    fontSize: 12,
                    color: token.colorTextTertiary,
                    whiteSpace: 'nowrap',
                    userSelect: 'none',
                }}
            >
                {routePrefix}
            </span>
        </Tooltip>
    ) : null;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <AutoComplete
                    size="small"
                    disabled={disabled}
                    value={apiRoute}
                    onChange={setApiRoute}
                    onSelect={(value, option) => onRouteSelect(String(value), option as SqlEditorSnippetOption)}
                    options={routeOptions}
                    placeholder={isZh ? '输入或选择已有路由' : 'Type or select an existing route'}
                    prefix={prefixNode}
                    filterOption={(inputValue, option) =>
                        String(option?.value).toUpperCase().includes(inputValue.toUpperCase())
                    }
                    style={{ flex: 1, minWidth: 0 }}
                />
                <Tooltip mouseEnterDelay={0.3} placement="topLeft" title={routeHint}>
                    <InfoCircleOutlined style={{ color: token.colorTextQuaternary, cursor: 'help', flexShrink: 0 }} />
                </Tooltip>
            </div>
            {apiRoute ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <Typography.Text
                        copyable={{
                            text: routePreview,
                            tooltips: [isZh ? '复制完整接口' : 'Copy endpoint', isZh ? '已复制' : 'Copied'],
                        }}
                        style={{
                            fontFamily: token.fontFamilyCode,
                            fontSize: 12,
                            color: token.colorTextSecondary,
                            wordBreak: 'break-all',
                        }}
                    >
                        {routePreview}
                    </Typography.Text>
                </div>
            ) : null}
        </div>
    );
};
