import type React from 'react';

export const fieldStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minWidth: 220,
    flex: '1 1 220px',
};

export const fieldWideStyle: React.CSSProperties = {
    ...fieldStyle,
    minWidth: 280,
    flex: '1.2 1 280px',
};

export const fieldExtraWideStyle: React.CSSProperties = {
    ...fieldStyle,
    minWidth: 340,
    flex: '1.5 1 340px',
};

export const labelStyle: React.CSSProperties = {
    fontSize: 12,
    color: '#666',
    flex: '0 0 auto',
    whiteSpace: 'nowrap',
};

export const controlWrapStyle: React.CSSProperties = {
    minWidth: 0,
    flex: '1 1 auto',
};

export const toolbarShellStyle: React.CSSProperties = {
    padding: '12px 16px',
    borderBottom: '1px solid #f0f0f0',
    background: '#fafafa',
};

export const fieldRowStyle: React.CSSProperties = {
    display: 'flex',
    gap: 10,
    alignItems: 'center',
    flexWrap: 'wrap',
};
