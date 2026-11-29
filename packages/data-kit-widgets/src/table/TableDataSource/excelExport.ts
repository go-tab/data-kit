import type { SqlSourceColumnConfig } from '@go-table/data-kit';
import { resolveColumnChildren } from '@go-table/data-kit';
import type { ColumnsType } from 'antd/es/table';
import { buildColumnDisplayValue } from './runtime';

type ExportColumn = {
    key: string;
    dataIndex: string;
    title: string;
    width?: number;
    config?: SqlSourceColumnConfig;
};

const INVALID_FILE_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;
type DisplayColumnConfig = SqlSourceColumnConfig & {
    emptyText?: string;
    prefix?: string;
    suffix?: string;
};

const textEncoder = new TextEncoder();

const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let index = 0; index < 256; index += 1) {
        let value = index;
        for (let bit = 0; bit < 8; bit += 1) {
            value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
        }
        table[index] = value >>> 0;
    }
    return table;
})();

const crc32 = (data: Uint8Array) => {
    let crc = 0xffffffff;
    for (let index = 0; index < data.length; index += 1) {
        crc = crcTable[(crc ^ data[index]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
};

const writeUint16 = (target: Uint8Array, offset: number, value: number) => {
    target[offset] = value & 0xff;
    target[offset + 1] = (value >>> 8) & 0xff;
};

const writeUint32 = (target: Uint8Array, offset: number, value: number) => {
    target[offset] = value & 0xff;
    target[offset + 1] = (value >>> 8) & 0xff;
    target[offset + 2] = (value >>> 16) & 0xff;
    target[offset + 3] = (value >>> 24) & 0xff;
};

const concatBytes = (chunks: Uint8Array[]) => {
    const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const result = new Uint8Array(totalLength);
    let offset = 0;
    chunks.forEach((chunk) => {
        result.set(chunk, offset);
        offset += chunk.length;
    });
    return result;
};

const getDosDateTime = (date = new Date()) => {
    const year = Math.max(1980, date.getFullYear());
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
    const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    return { dosDate, dosTime };
};

const buildZip = (files: Array<{ path: string; content: string }>) => {
    const chunks: Uint8Array[] = [];
    const centralDirectoryChunks: Uint8Array[] = [];
    let offset = 0;
    const { dosDate, dosTime } = getDosDateTime();

    files.forEach((file) => {
        const nameBytes = textEncoder.encode(file.path);
        const dataBytes = textEncoder.encode(file.content);
        const checksum = crc32(dataBytes);
        const localHeader = new Uint8Array(30 + nameBytes.length);

        writeUint32(localHeader, 0, 0x04034b50);
        writeUint16(localHeader, 4, 20);
        writeUint16(localHeader, 6, 0x0800);
        writeUint16(localHeader, 8, 0);
        writeUint16(localHeader, 10, dosTime);
        writeUint16(localHeader, 12, dosDate);
        writeUint32(localHeader, 14, checksum);
        writeUint32(localHeader, 18, dataBytes.length);
        writeUint32(localHeader, 22, dataBytes.length);
        writeUint16(localHeader, 26, nameBytes.length);
        writeUint16(localHeader, 28, 0);
        localHeader.set(nameBytes, 30);

        chunks.push(localHeader, dataBytes);

        const centralHeader = new Uint8Array(46 + nameBytes.length);
        writeUint32(centralHeader, 0, 0x02014b50);
        writeUint16(centralHeader, 4, 20);
        writeUint16(centralHeader, 6, 20);
        writeUint16(centralHeader, 8, 0x0800);
        writeUint16(centralHeader, 10, 0);
        writeUint16(centralHeader, 12, dosTime);
        writeUint16(centralHeader, 14, dosDate);
        writeUint32(centralHeader, 16, checksum);
        writeUint32(centralHeader, 20, dataBytes.length);
        writeUint32(centralHeader, 24, dataBytes.length);
        writeUint16(centralHeader, 28, nameBytes.length);
        writeUint16(centralHeader, 30, 0);
        writeUint16(centralHeader, 32, 0);
        writeUint16(centralHeader, 34, 0);
        writeUint16(centralHeader, 36, 0);
        writeUint32(centralHeader, 38, 0);
        writeUint32(centralHeader, 42, offset);
        centralHeader.set(nameBytes, 46);
        centralDirectoryChunks.push(centralHeader);

        offset += localHeader.length + dataBytes.length;
    });

    const centralDirectory = concatBytes(centralDirectoryChunks);
    const endOfCentralDirectory = new Uint8Array(22);
    writeUint32(endOfCentralDirectory, 0, 0x06054b50);
    writeUint16(endOfCentralDirectory, 4, 0);
    writeUint16(endOfCentralDirectory, 6, 0);
    writeUint16(endOfCentralDirectory, 8, files.length);
    writeUint16(endOfCentralDirectory, 10, files.length);
    writeUint32(endOfCentralDirectory, 12, centralDirectory.length);
    writeUint32(endOfCentralDirectory, 16, offset);
    writeUint16(endOfCentralDirectory, 20, 0);

    return concatBytes([...chunks, centralDirectory, endOfCentralDirectory]);
};

const escapeXml = (value: unknown) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

const sanitizeFileName = (name?: string) => {
    const value = String(name || 'report').replace(INVALID_FILE_CHARS, '_').trim();
    return value || 'report';
};

const sanitizeSheetName = (name?: string) => {
    const value = String(name || 'Sheet1')
        .replace(/[\[\]:*?/\\]/g, ' ')
        .trim()
        .slice(0, 31);
    return value || 'Sheet1';
};

const getColumnKey = (column: ColumnsType<any>[number], index: number) => {
    if ('key' in column && column.key !== undefined) return String(column.key);
    if ('dataIndex' in column && column.dataIndex !== undefined) return String(column.dataIndex);
    return String(index);
};

const getColumnTitle = (column: ColumnsType<any>[number], fallback: string) => {
    if (typeof column.title === 'string' || typeof column.title === 'number') {
        return String(column.title);
    }
    return fallback;
};

const flattenAntdColumns = (columns: ColumnsType<any>, parentTitle = ''): ExportColumn[] =>
    columns.flatMap((column, index) => {
        const key = getColumnKey(column, index);
        const title = getColumnTitle(column, key);
        const titlePath = parentTitle ? `${parentTitle} / ${title}` : title;
        const children = (column as any).children;
        if (Array.isArray(children) && children.length > 0) {
            return flattenAntdColumns(children, titlePath);
        }
        const dataIndex = 'dataIndex' in column && column.dataIndex !== undefined ? String(column.dataIndex) : key;
        const width = typeof column.width === 'number' ? column.width : undefined;
        return [{ key, dataIndex, title: titlePath, width }];
    });

const flattenConfigColumns = (columns?: SqlSourceColumnConfig[], parentTitle = ''): ExportColumn[] => {
    if (!Array.isArray(columns)) {
        return [];
    }
    return columns.flatMap((column, index) => {
        if (column.visible === false) {
            return [];
        }
        const key = column.key || column.dataIndex || String(index);
        const title = column.title || key;
        const titlePath = parentTitle ? `${parentTitle} / ${title}` : title;
        const children = resolveColumnChildren(column);
        if (Array.isArray(children) && children.length > 0) {
            return flattenConfigColumns(children, titlePath);
        }
        return [
            {
                key,
                dataIndex: column.dataIndex || column.key,
                title: titlePath,
                width: column.width,
                config: column,
            },
        ];
    });
};

const resolveExportColumns = (columns: ColumnsType<any>, configColumns?: SqlSourceColumnConfig[]) => {
    const configLeafColumns = flattenConfigColumns(configColumns);
    if (configLeafColumns.length > 0) {
        return configLeafColumns;
    }
    return flattenAntdColumns(columns);
};

const columnName = (index: number) => {
    let value = index + 1;
    let result = '';
    while (value > 0) {
        const remainder = (value - 1) % 26;
        result = String.fromCharCode(65 + remainder) + result;
        value = Math.floor((value - 1) / 26);
    }
    return result;
};

const isNumberLike = (value: unknown) => {
    if (typeof value === 'number') {
        return Number.isFinite(value);
    }
    return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));
};

const buildCellXml = (rowIndex: number, columnIndex: number, value: unknown, forceText: boolean) => {
    const cellRef = `${columnName(columnIndex)}${rowIndex + 1}`;
    if (value === null || value === undefined || value === '') {
        return `<c r="${cellRef}"/>`;
    }
    if (!forceText && isNumberLike(value)) {
        return `<c r="${cellRef}"><v>${Number(value)}</v></c>`;
    }
    return `<c r="${cellRef}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
};

const buildWorksheetXml = (columns: ExportColumn[], rows: Record<string, unknown>[], exportDisplayValues: boolean) => {
    const sheetRows = [
        columns.map((column) => column.title),
        ...rows.map((row) =>
            columns.map((column) => {
                const rawValue = row?.[column.dataIndex];
                return exportDisplayValues && column.config
                    ? buildColumnDisplayValue(column.config as DisplayColumnConfig, rawValue)
                    : rawValue;
            }),
        ),
    ];
    const rowXml = sheetRows
        .map((values, rowIndex) => {
            const cells = values.map((value, columnIndex) => buildCellXml(rowIndex, columnIndex, value, rowIndex === 0 || exportDisplayValues));
            return `<row r="${rowIndex + 1}">${cells.join('')}</row>`;
        })
        .join('');
    const colXml = columns
        .map((column, index) => {
            const width = Math.max(8, Math.min(60, Math.round(((column.width || 96) / 7) * 10) / 10));
            return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`;
        })
        .join('');
    const lastColumn = columnName(Math.max(columns.length - 1, 0));
    const lastRow = Math.max(sheetRows.length, 1);

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <dimension ref="A1:${lastColumn}${lastRow}"/>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>${colXml}</cols>
  <sheetData>${rowXml}</sheetData>
</worksheet>`;
};

const buildWorkbookXml = (sheetName: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

const xlsxFiles = (sheetName: string, worksheetXml: string) => [
    {
        path: '[Content_Types].xml',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
    },
    {
        path: '_rels/.rels',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
        path: 'xl/workbook.xml',
        content: buildWorkbookXml(sheetName),
    },
    {
        path: 'xl/_rels/workbook.xml.rels',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`,
    },
    {
        path: 'xl/worksheets/sheet1.xml',
        content: worksheetXml,
    },
];

export const downloadTableAsXlsx = ({
    columns,
    configColumns,
    exportDisplayValues = true,
    fileName,
    rows,
    sheetName,
}: {
    columns: ColumnsType<any>;
    configColumns?: SqlSourceColumnConfig[];
    exportDisplayValues?: boolean;
    fileName?: string;
    rows: Record<string, unknown>[];
    sheetName?: string;
}) => {
    const exportColumns = resolveExportColumns(columns, configColumns);
    const resolvedSheetName = sanitizeSheetName(sheetName || fileName);
    const worksheetXml = buildWorksheetXml(exportColumns, rows, exportDisplayValues);
    const zipBytes = buildZip(xlsxFiles(resolvedSheetName, worksheetXml));
    const blob = new Blob([zipBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFileName(fileName)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
};
