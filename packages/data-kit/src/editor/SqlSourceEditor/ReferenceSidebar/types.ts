import type React from 'react';
import type { SqlSourceKind } from '../../../core/sqlSource';

export interface SqlSourceReferenceCardItem {
    id: string;
    title: string;
    description: React.ReactNode;
    code?: string;
    copyText?: string;
    onApply?: () => void;
    recommended?: boolean;
}

export interface SqlSourceReferenceTemplate {
    id: string;
    title: string;
    description: string;
    code?: string;
    recommended?: boolean;
}

export interface SqlSourceThreePaneLayoutProps {
    kind?: SqlSourceKind;
    leftPane: React.ReactNode;
    leftTitle: React.ReactNode;
    readOnly?: boolean;
    referenceCards: SqlSourceReferenceCardItem[];
    referenceBody?: React.ReactNode;
    referenceHeaderExtra?: React.ReactNode;
    referenceIntro?: React.ReactNode;
    referenceTitle: React.ReactNode;
    selectedCategory: SqlSourceKind;
    showCategoryAlert?: boolean;
}
