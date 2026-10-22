// Global save/toggle hotkeys are scoped here so the drawer shell does not need
// inline window event bookkeeping.
import React from 'react';

const isApplePlatform = () => {
    if (typeof window === 'undefined') {
        return false;
    }

    const navigatorData = window.navigator as Navigator & {
        userAgentData?: {
            platform?: string;
        };
    };
    const platform = navigatorData.userAgentData?.platform || window.navigator.userAgent || '';
    return /Mac|iPhone|iPad|iPod/i.test(platform);
};

const isToggleEditingHotkey = (event: KeyboardEvent) => {
    if (!event.altKey || event.ctrlKey || event.metaKey) {
        return false;
    }

    const expectedCode = isApplePlatform() ? 'KeyE' : 'KeyQ';
    return event.code === expectedCode;
};

export const useEditorShortcuts = ({
    editUnlocked,
    handleSave,
    toggleEditing,
    visible,
}: {
    editUnlocked: boolean;
    handleSave: () => void;
    toggleEditing: () => void;
    visible: boolean;
}) => {
    React.useEffect(() => {
        if (!visible) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (isToggleEditingHotkey(event)) {
                event.preventDefault();
                toggleEditing();
                return;
            }
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                event.preventDefault();
                if (!editUnlocked) {
                    return;
                }
                handleSave();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [editUnlocked, handleSave, toggleEditing, visible]);
};
