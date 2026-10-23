import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    useDataSourceAppMessage,
    useDataSourceResolvedBoardParams,
    useDataSourceServices,
} from '../adapters';
import { parseSqlExecutionError } from './sqlExecutionError';
import { normalizeQueryResponse } from './sqlExecutionResponse';

// 结果预览表按运行时值推断数字列：数字列右对齐更易对齐小数位，
// 文本列保持 AntD 默认左对齐。只采样前 200 行，避免大结果集重复扫描。
const isNumericColumn = (rows: any[], key: string): boolean => {
    let sawValue = false;
    const sampleSize = Math.min(rows.length, 200);
    for (let index = 0; index < sampleSize; index += 1) {
        const value = rows[index]?.[key];
        if (value === null || value === undefined || value === '') continue;
        if (typeof value !== 'number' || !Number.isFinite(value)) return false;
        sawValue = true;
    }
    return sawValue;
};

export const useSqlExecution = () => {
    const { t } = useTranslation();
    const message = useDataSourceAppMessage();
    const { previewSQL, runQuery } = useDataSourceServices();
    const [running, setRunning] = useState(false);
    const [result, setResult] = useState<any[]>([]);
    const [columnOrder, setColumnOrder] = useState<string[]>([]);
    const [columns, setColumns] = useState<any[]>([]);
    const [executionTime, setExecutionTime] = useState<number>(0);
    const [runError, setRunError] = useState<string | null>(null);
    const [runErrorDetails, setRunErrorDetails] = useState<string | null>(null);
    const [compiling, setCompiling] = useState(false);
    const [compiledSql, setCompiledSql] = useState<string>('');
    // 记录 compiledSql 是由哪份模板生成的:模板再被编辑后即可判定"可执行 SQL 已过期"
    const [compiledFromSql, setCompiledFromSql] = useState<string>('');
    // 编辑器「运行/预览」的参数底座：includeManagedParams=true，同时带上
    // ① 页面共享变量(sharedParams,屏幕参数控件等)与 ② owner 级局部导出变量
    // (如表格组件导出的 dataTable.selected.row_data)。此前只取 shared,导致
    // 看板右键打开编辑器点运行时,消费"选中行"类变量的 SQL 必然 MISSING_QUERY_PARAMS。
    const boardParams = useDataSourceResolvedBoardParams({}, true);

    const resetExecution = useCallback(() => {
        setResult([]);
        setColumnOrder([]);
        setColumns([]);
        setExecutionTime(0);
        setRunError(null);
        setRunErrorDetails(null);
        setCompiledSql('');
        setCompiledFromSql('');
    }, []);

    // skipCompileSync：调用方传入的已是可执行 SQL（参数已渲染）时使用，跳过 previewSQL 请求，
    // 避免把「可执行 SQL」回写成编译结果、导致模板 ⇄ 可执行对照被误判为「模板已修改」。
    const executeQuery = useCallback(
        async (
            sql: string,
            datasourceId: number | undefined,
            params: Record<string, any> = {},
            options?: { skipCompileSync?: boolean },
        ): Promise<boolean> => {
            if (!sql.trim()) return false;
            if (!datasourceId) {
                message.error(t('indicator.select_datasource'));
                return false;
            }

            const resolvedParams = {
                ...boardParams,
                ...params,
            };

            setRunning(true);
            setRunError(null);
            setRunErrorDetails(null);
            const startTime = Date.now();

            try {
                const [previewResult, queryResult] = await Promise.allSettled([
                    options?.skipCompileSync
                        ? Promise.resolve(null)
                        : previewSQL({
                              sql,
                              para: resolvedParams,
                              datasource_id: datasourceId,
                          }),
                    runQuery({
                        sql,
                        para: resolvedParams,
                        datasource_id: datasourceId,
                        include_meta: true,
                    }),
                ]);

                if (
                    !options?.skipCompileSync &&
                    previewResult.status === 'fulfilled' &&
                    previewResult.value?.sql
                ) {
                    setCompiledSql(previewResult.value.sql);
                    setCompiledFromSql(sql);
                }

                if (queryResult.status === 'rejected') {
                    throw queryResult.reason;
                }

                const response = queryResult.value;

                const duration = Date.now() - startTime;
                setExecutionTime(duration);

                const { columnOrder: nextColumnOrder, rows } = normalizeQueryResponse(response);

                if (Array.isArray(rows)) {
                    setResult(rows);
                    setColumnOrder(nextColumnOrder);
                    if (nextColumnOrder.length > 0) {
                        const cols = nextColumnOrder.map((key) => ({
                            title: key,
                            dataIndex: key,
                            key: key,
                            ellipsis: true,
                            width: 150, // Default width for better scrolling
                            align: isNumericColumn(rows, key) ? ('right' as const) : undefined,
                            render: (text: any) => {
                                if (text === null) return <span style={{ color: '#ccc' }}>NULL</span>;
                                if (typeof text === 'object') return JSON.stringify(text);
                                return String(text);
                            },
                        }));
                        setColumns(cols);
                    } else {
                        setColumns([]);
                    }
                    message.success(t('indicator.query_executed', { duration, rows: rows.length }));
                    return true;
                } else {
                    setResult([]);
                    setColumnOrder([]);
                    setColumns([]);
                    message.warning(t('indicator.no_data_returned'));
                    return false;
                }
            } catch (error: any) {
                console.error('Run query failed:', error);
                const errorInfo = parseSqlExecutionError(error, t('indicator.unknown_error'));
                setRunError(errorInfo.message);
                setRunErrorDetails(errorInfo.details);
                message.error(t('indicator.run_failed', { error: errorInfo.message }));
                return false;
            } finally {
                setRunning(false);
            }
        },
        [boardParams, t],
    );

    const previewQuery = useCallback(
        async (
            sql: string,
            datasourceId: number | undefined,
            params: Record<string, any> = {},
            options?: { silent?: boolean },
        ): Promise<boolean> => {
            const silent = options?.silent === true;
            if (!sql.trim()) return false;
            if (!datasourceId) {
                if (!silent) {
                    message.error(t('indicator.select_datasource'));
                }
                return false;
            }

            const resolvedParams = {
                ...boardParams,
                ...params,
            };

            setCompiling(true);
            try {
                const response = await previewSQL({
                    sql,
                    para: resolvedParams,
                    datasource_id: datasourceId,
                });

                if (response && response.sql) {
                    setCompiledSql(response.sql);
                    setCompiledFromSql(sql);
                    return true;
                } else {
                    if (!silent) {
                        message.warning(t('indicator.no_sql_returned'));
                    }
                    return false;
                }
            } catch (error: any) {
                console.error('Preview SQL failed:', error);
                if (!silent) {
                    const errorText = parseSqlExecutionError(error, t('indicator.unknown_error')).message;
                    message.error(t('indicator.preview_failed', { error: errorText }));
                }
                return false;
            } finally {
                setCompiling(false);
            }
        },
        [boardParams, t],
    );

    return {
        running,
        result,
        columnOrder,
        columns,
        executionTime,
        runError,
        runErrorDetails,
        compiling,
        compiledSql,
        compiledFromSql,
        executeQuery,
        previewQuery,
        resetExecution,
    };
};
