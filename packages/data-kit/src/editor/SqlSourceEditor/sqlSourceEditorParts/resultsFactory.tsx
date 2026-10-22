import { SqlResultsPanel } from '../SqlResultsPanel';
import type { RenderSqlSourceEditorResultsArgs } from './types';

export const renderSqlSourceEditorResults = ({ activeSection, editorState }: RenderSqlSourceEditorResultsArgs) => {
    if (activeSection !== 'data') {
        return undefined;
    }

    return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div style={{ flex: 1, minHeight: 0 }}>
                <SqlResultsPanel
                    result={editorState.result}
                    columnOrder={editorState.columnOrder}
                    columns={editorState.columns}
                    activeTab={editorState.activeResultTab}
                    setActiveTab={editorState.setActiveResultTab}
                    runError={editorState.runError}
                    runErrorDetails={editorState.runErrorDetails}
                    executionTime={editorState.executionTime}
                    datasourceId={editorState.datasourceId}
                />
            </div>
        </div>
    );
};
