import { ConfigTab } from '../tabs/ConfigTab';
import { DataTab } from '../tabs/DataTab';
import { DetailsTab } from '../tabs/DetailsTab';
import { EventTab } from '../tabs/EventTab';
import type { RenderSqlSourceEditorContentArgs } from './types';

export const renderSqlSourceEditorContent = ({
    activeSection,
    availableTopicOptions,
    datasources,
    dependencyCyclePath,
    editUnlocked,
    editorConfig,
    editorState,
    handleMainTableSelect,
    kind,
    kindLabel,
    isZh,
    mainTableOptions,
    mode,
    onBlockedEdit,
    ownExportVariableNames,
    resolvedParams,
    routeHint,
    routeOptions,
    routePrefix,
    routePreview,
    setHasSelection,
    visible,
    onRouteSelect,
}: RenderSqlSourceEditorContentArgs) => {
    if (activeSection === 'data') {
        return (
            <DataTab
                active={visible}
                compiledFromSql={editorState.compiledFromSql}
                compiledSql={editorState.compiledSql}
                compiling={editorState.compiling}
                datasourceId={editorState.datasourceId}
                dependencyCyclePath={dependencyCyclePath}
                kind={kind}
                value={editorState.sql}
                onChange={editorState.setSql}
                onBlockedEdit={onBlockedEdit}
                readOnly={!editUnlocked}
                onRequestCompile={() => {
                    void editorState.handlePreview();
                }}
                onExecuteSql={async (payload) => {
                    const success = await editorState.executeQuery(
                        payload.sql,
                        editorState.datasourceId,
                        {},
                        { skipCompileSync: true },
                    );
                    editorState.setActiveResultTab(success ? 'table' : 'info');
                }}
                onSelectionChange={setHasSelection}
                onSqlViewModeChange={editorState.setSqlViewMode}
                sourceRoute={editorState.apiRoute}
                excludedParamKeys={ownExportVariableNames}
                missingMockKeys={editorState.missingMockKeys}
                mockParams={editorState.savedParams || {}}
                mockReadOnly={mode === 'drawer' ? !editUnlocked : false}
                mode={mode}
                onFillMissingMockParams={editorState.fillMissingMockParams}
                onMockParamsChange={editorState.setSavedParams}
                onParamSourceModeChange={editorState.setParamSourceMode}
                pageParams={editorState.pageParams}
                paramSourceMode={editorState.paramSourceMode}
                params={resolvedParams}
                sqlViewMode={editorState.sqlViewMode}
                usedParamKeys={editorState.usedParamKeys}
            />
        );
    }

    if (activeSection === 'details') {
        return (
            <DetailsTab
                availableTopicOptions={availableTopicOptions}
                apiRoute={editorState.apiRoute}
                cacheTimeMs={editorState.cacheTimeMs}
                datasources={datasources}
                datasourceId={editorState.datasourceId}
                description={editorState.description}
                handleMainTableSelect={handleMainTableSelect}
                isZh={isZh}
                kindLabel={kindLabel}
                mainTable={editorState.mainTable}
                mainTableOptions={mainTableOptions}
                readOnly={!editUnlocked}
                variant={mode === 'page' ? 'page' : 'drawer'}
                routeReadOnly={editorConfig?.lockApiRoute === true}
                routeHint={routeHint}
                routeOptions={routeOptions}
                routePrefix={routePrefix}
                routePreview={routePreview}
                setApiRoute={editorState.setApiRoute}
                setCacheTimeMs={editorState.setCacheTimeMs}
                setDatasourceId={editorState.setDatasourceId}
                setDescription={editorState.setDescription}
                setMainTable={editorState.setMainTable}
                setSourceName={editorState.setName}
                setTopicId={editorState.setTopicId}
                sourceName={editorState.name}
                topicId={editorState.topicId}
                onRouteSelect={onRouteSelect}
            />
        );
    }

    if (activeSection === 'config') {
        return (
            <ConfigTab
                controlKind={editorConfig?.controlKind}
                isZh={isZh}
                kind={kind}
                value={editorState.configText}
                error={editorState.configError}
                ownSourceId={editorState.apiRoute || editorState.name}
                params={resolvedParams}
                readOnly={!editUnlocked}
                defaultConfigHint={editorConfig?.defaultConfigHint}
                isUsingGeneratedDefault={editorState.isUsingGeneratedDefaultConfig}
                onChange={editorState.setConfigText}
                resultColumnKeys={editorState.columnOrder}
                valueOrigin={editorConfig?.valueOrigin}
            />
        );
    }

    return (
        <EventTab
            kind={kind}
            value={editorState.eventText}
            error={editorState.eventError}
            readOnly={!editUnlocked}
            onChange={editorState.setEventText}
        />
    );
};
