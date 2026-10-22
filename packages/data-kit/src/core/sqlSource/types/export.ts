export interface SqlSourceExportFieldConfig {
    clearOnMissing?: boolean;
    field: string;
    variableName: string;
    enabled?: boolean;
}

export interface SqlSourceTableExportConfig {
    enableCellField?: boolean;
    enableCellValue?: boolean;
    enableCellRow?: boolean;
    enableCellCol?: boolean;
    enableCellRowData?: boolean;
    cellFieldVariableName?: string;
    cellValueVariableName?: string;
    cellRowVariableName?: string;
    cellColVariableName?: string;
    cellRowDataVariableName?: string;
}
