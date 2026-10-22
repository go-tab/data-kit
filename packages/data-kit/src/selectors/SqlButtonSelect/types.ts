import type React from 'react';
import type { SqlSnippetBinding, SqlSourceMeta } from '../../core/sqlSource';
import type { SelectControlOption } from '../selectControlRuntime';

export interface SqlButtonSelectProps {
    autoSelectFirst?: boolean;
    buttonMinWidth?: number;
    defaultMeta?: SqlSourceMeta;
    defaultSql?: string;
    defaultValue?: string;
    disabled?: boolean;
    editorSourceKey?: string;
    fullWidth?: boolean;
    layout?: 'segmented' | 'pill';
    onChange?: (value: string, option: SelectControlOption) => void;
    optionFilter?: (option: SelectControlOption) => boolean;
    params?: Record<string, any>;
    sqlBinding?: SqlSnippetBinding;
    style?: React.CSSProperties;
    syncBoardParams?: boolean;
    tone?: 'brand-primary' | 'business-blue' | 'cyan-contrast' | 'mint-primary' | 'slate-contrast' | 'soft-minimal';
    value?: string;
}
