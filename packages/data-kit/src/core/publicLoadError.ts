export const getPublicLoadErrorMessage = (language?: string) =>
    language?.startsWith('zh') ? '数据加载失败' : 'Failed to load data';
