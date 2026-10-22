import { message as antdMessage } from 'antd';

export const copyReferenceText = async (text: string) => {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            antdMessage.success('内容已复制');
            return;
        }

        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        antdMessage.success('内容已复制');
    } catch (error) {
        console.error('Failed to copy reference text:', error);
        antdMessage.error('复制失败');
    }
};
