import React from 'react';

export const useSqlSourceEditGuard = () => {
    const [editUnlocked, setEditUnlocked] = React.useState(false);
    const [blockedEditTick, setBlockedEditTick] = React.useState(0);

    const toggleEditing = React.useCallback(() => {
        setEditUnlocked((current) => !current);
    }, []);

    const relock = React.useCallback(() => {
        setEditUnlocked(false);
    }, []);

    // 只读状态下尝试输入时递增，用于提示「编辑」开关的位置。
    const notifyBlockedEdit = React.useCallback(() => {
        setBlockedEditTick((current) => current + 1);
    }, []);

    return {
        blockedEditTick,
        editUnlocked,
        notifyBlockedEdit,
        toggleEditing,
        relock,
    };
};
