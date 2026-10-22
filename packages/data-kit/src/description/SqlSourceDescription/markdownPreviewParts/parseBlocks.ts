// Block parsing stays separate from rendering so the lightweight markdown
// preview can evolve without mixing AST-ish logic into the TSX layer.
export type MarkdownBlock =
    | { type: 'heading'; level: number; text: string }
    | { type: 'paragraph'; lines: string[] }
    | { type: 'ul'; items: string[] }
    | { type: 'ol'; items: string[] }
    | { type: 'code'; language?: string; code: string };

export const parseMarkdownBlocks = (markdown: string): MarkdownBlock[] => {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const blocks: MarkdownBlock[] = [];
    let paragraph: string[] = [];
    let listItems: string[] = [];
    let listType: 'ul' | 'ol' | null = null;
    let inCodeBlock = false;
    let codeLanguage = '';
    let codeLines: string[] = [];

    const flushParagraph = () => {
        if (paragraph.length > 0) {
            blocks.push({ type: 'paragraph', lines: paragraph });
            paragraph = [];
        }
    };

    const flushList = () => {
        if (listType && listItems.length > 0) {
            blocks.push({ type: listType, items: listItems });
            listType = null;
            listItems = [];
        }
    };

    const flushCode = () => {
        if (codeLines.length > 0 || codeLanguage) {
            blocks.push({ type: 'code', language: codeLanguage || undefined, code: codeLines.join('\n') });
            codeLines = [];
            codeLanguage = '';
        }
    };

    lines.forEach((line) => {
        if (line.trim().startsWith('```')) {
            flushParagraph();
            flushList();

            if (!inCodeBlock) {
                inCodeBlock = true;
                codeLanguage = line.trim().slice(3).trim();
                codeLines = [];
            } else {
                inCodeBlock = false;
                flushCode();
            }
            return;
        }

        if (inCodeBlock) {
            codeLines.push(line);
            return;
        }

        if (!line.trim()) {
            flushParagraph();
            flushList();
            return;
        }

        const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
        if (headingMatch) {
            flushParagraph();
            flushList();
            blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2] });
            return;
        }

        const unorderedMatch = line.match(/^[-*]\s+(.*)$/);
        if (unorderedMatch) {
            flushParagraph();
            if (listType !== 'ul') {
                flushList();
                listType = 'ul';
            }
            listItems.push(unorderedMatch[1]);
            return;
        }

        const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
        if (orderedMatch) {
            flushParagraph();
            if (listType !== 'ol') {
                flushList();
                listType = 'ol';
            }
            listItems.push(orderedMatch[1]);
            return;
        }

        flushList();
        paragraph.push(line);
    });

    flushParagraph();
    flushList();
    if (inCodeBlock) {
        flushCode();
    }

    return blocks;
};
