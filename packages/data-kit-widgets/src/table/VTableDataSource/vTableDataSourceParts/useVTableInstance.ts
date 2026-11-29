import React from 'react';
import * as VTable from '@visactor/vtable';
import type { DataSourceAdapters } from '@go-table/data-kit';

// The imperative VisActor table lifecycle is isolated here so the public data
// source component stays closer to a declarative React shell.
export const useVTableInstance = <Row extends Record<string, any>>({
    adapters,
    exportFields,
    sharedExportFields,
    onRecordClick,
    onCellHover,
    onCellLeave,
    option,
    ownerKey,
}: {
    adapters: DataSourceAdapters;
    exportFields: Array<Record<string, any>>;
    sharedExportFields: Array<Record<string, any>>;
    onRecordClick?: (
        row: Row,
        payload?: {
            col?: number;
            field?: string;
            row?: number;
            rowData: Row;
            value?: unknown;
        },
    ) => void;
    onCellHover?: (args: any) => void;
    onCellLeave?: () => void;
    option: unknown;
    ownerKey?: string;
}) => {
    const containerRef = React.useRef<HTMLDivElement | null>(null);
    const tableRef = React.useRef<any>(null);
    const optionRef = React.useRef(option);

    optionRef.current = option;

    const bindTableEvents = React.useCallback(() => {
        if (
            !tableRef.current ||
            (!onRecordClick && !onCellHover && !onCellLeave && exportFields.length === 0 && sharedExportFields.length === 0)
        ) {
            return;
        }

        const table = tableRef.current;

        table.on(VTable.TABLE_EVENT_TYPE.CLICK_CELL, (args: any) => {
            if (args?.row == null || args.row < 1 || !args?.originData) {
                return;
            }
            const exportPayload = {
                ...args.originData,
                __vtable_col: args.col,
                __vtable_row: args.row,
                __vtable_field: args.field,
                __vtable_value: args.value,
                __vtable_row_data: JSON.stringify(args.originData),
            };
            if (ownerKey && exportFields.length > 0) {
                adapters.boardRuntime.syncParamsByExportFields(
                    exportFields,
                    exportPayload,
                    { ownerKey },
                );
            }
            if (sharedExportFields.length > 0) {
                adapters.boardRuntime.syncParamsByExportFields(sharedExportFields, exportPayload, { scope: 'shared' });
            }
            onRecordClick?.(args.originData, {
                col: args.col,
                field: args.field,
                row: args.row,
                rowData: args.originData,
                value: args.value,
            });
        });

        const enrichCellEventArgs = (args: any) => {
            if (args?.col == null || args?.row == null || typeof table.getCellInfo !== 'function') {
                return args;
            }
            return {
                ...table.getCellInfo(args.col, args.row),
                ...args,
            };
        };

        if (onCellHover) {
            table.on(VTable.TABLE_EVENT_TYPE.MOUSEENTER_CELL, (args: any) => onCellHover(enrichCellEventArgs(args)));
            table.on(VTable.TABLE_EVENT_TYPE.MOUSEMOVE_CELL, (args: any) => onCellHover(enrichCellEventArgs(args)));
        }
        if (onCellLeave) {
            table.on(VTable.TABLE_EVENT_TYPE.MOUSELEAVE_CELL, onCellLeave);
            table.on(VTable.TABLE_EVENT_TYPE.MOUSELEAVE_TABLE, onCellLeave);
        }
    }, [adapters, exportFields, onCellHover, onCellLeave, onRecordClick, ownerKey, sharedExportFields]);

    const mountTable = React.useCallback(() => {
        if (!containerRef.current) {
            return;
        }

        tableRef.current?.release?.();
        tableRef.current = new VTable.ListTable(containerRef.current, optionRef.current as any);
        bindTableEvents();
    }, [bindTableEvents]);

    React.useEffect(() => {
        if (!containerRef.current) {
            return;
        }

        mountTable();

        return () => {
            tableRef.current?.release?.();
            tableRef.current = null;
        };
    }, [mountTable, option]);

    React.useEffect(() => {
        const container = containerRef.current;
        if (!container || typeof ResizeObserver === 'undefined') {
            return;
        }

        let frameId = 0;
        const observer = new ResizeObserver(() => {
            cancelAnimationFrame(frameId);
            frameId = requestAnimationFrame(() => {
                const table = tableRef.current;
                if (!table) {
                    return;
                }

                if (typeof table.resize === 'function') {
                    table.resize();
                    return;
                }

                if (typeof table.render === 'function') {
                    table.render();
                    return;
                }

                mountTable();
            });
        });

        observer.observe(container);
        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
        };
    }, [mountTable]);

    return containerRef;
};
