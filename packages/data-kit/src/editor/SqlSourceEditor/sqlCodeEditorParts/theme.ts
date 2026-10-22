// Monaco theme registration lives in a tiny helper so editor bootstrapping can
// reuse it without repeating token colors across lifecycle hooks.
export const defineUbuntuInkTheme = (monaco: any) => {
    monaco.editor.defineTheme('ubuntu-ink-theme', {
        base: 'vs',
        inherit: true,
        rules: [
            { token: 'identifier.quote.sql', foreground: '300A24', fontStyle: 'bold' },
            { token: 'identifier.quote.mysql', foreground: '300A24', fontStyle: 'bold' },
            { token: 'string.backtick', foreground: '300A24', fontStyle: 'bold' },
        ],
        colors: {
            // VS Code 同款：minimap 视口滑块用中性半透明灰，不叠加主题色，避免悬停时出现大片纯色。
            // 注意：Monaco 0.55 的主题色解析器不支持 rgba()，非法值会回退成纯红 #ff0000；这里统一用 #RRGGBBAA。
            'minimapSlider.background': '#64646433',
            'minimapSlider.hoverBackground': '#64646459',
            'minimapSlider.activeBackground': '#64646473',
        },
    });
};
