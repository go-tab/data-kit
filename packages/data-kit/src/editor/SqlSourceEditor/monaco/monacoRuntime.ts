import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';

type MonacoEditorComponent = (typeof import('@monaco-editor/react'))['default'];
type MonacoDiffEditorComponent = (typeof import('@monaco-editor/react'))['DiffEditor'];
type MonacoModule = typeof import('monaco-editor');

type MonacoEnvironmentConfig = {
    getWorker: (_workerId: string, label: string) => Worker;
};

let monacoLoaderPromise: Promise<{
    DiffEditorComponent: MonacoDiffEditorComponent;
    EditorComponent: MonacoEditorComponent;
    monaco: MonacoModule;
}> | null = null;

const getMonacoEnvironmentTarget = () =>
    globalThis as typeof globalThis & {
        MonacoEnvironment?: MonacoEnvironmentConfig;
    };

const configureMonacoEnvironment = () => {
    const monacoEnvironmentTarget = getMonacoEnvironmentTarget();
    if (monacoEnvironmentTarget.MonacoEnvironment) {
        return;
    }

    monacoEnvironmentTarget.MonacoEnvironment = {
        getWorker: (_workerId, label) => {
            if (label === 'json') {
                return new JsonWorker();
            }

            return new EditorWorker();
        },
    };
};

// monaco 官方中文语言包必须在 monaco 主包求值前加载（写入 globalThis._VSCODE_NLS_MESSAGES / _VSCODE_NLS_LANGUAGE）。
// 加载后 monaco 全部内置文案（右键菜单、查找面板、只读提示等）都会显示中文。
const loadMonacoNlsZhCn = async () => {
    await import('monaco-editor/nls/lang/zh-cn.js');

    // 只读提示改为本产品可操作文案：编辑器顶部有「编辑」按钮（锁形开关）解锁后才能输入。
    const target = globalThis as typeof globalThis & { _VSCODE_NLS_MESSAGES?: unknown };
    const messages = target._VSCODE_NLS_MESSAGES;
    if (Array.isArray(messages)) {
        const index = messages.indexOf('无法在只读编辑器中编辑');
        if (index >= 0) {
            messages[index] = '请打开编辑开关';
        }
    }
};

// monaco 0.57 起 JSON 语言服务的默认值不再挂到 monaco.languages.json（该命名空间已不存在，
// 访问会抛 Cannot read properties of undefined (reading 'jsonDefaults')），
// 只能从 features/json/register 模块拿到。配置页（ConfigTab）的 JSON 编辑器需要允许注释、忽略尾逗号，
// 统一在加载器里设一次，避免每个编辑器 onMount 里再去摸不存在的命名空间。
const configureJsonLanguageDefaults = async () => {
    try {
        const { jsonDefaults } = await import('monaco-editor/languages/features/json/register.js');
        jsonDefaults.setDiagnosticsOptions({
            allowComments: true,
            enableSchemaRequest: false,
            schemas: [],
            trailingCommas: 'ignore',
            validate: true,
        });
    } catch (error) {
        // 诊断选项只是体验增强：取不到就回退 monaco 默认值（尾逗号会被标红），编辑器本身照常可用
        console.warn('设置 JSON 语言诊断失败，回退默认值', error);
    }
};

export const loadMonacoEditor = async () => {
    if (!monacoLoaderPromise) {
        configureMonacoEnvironment();
        monacoLoaderPromise = Promise.all([
            import('@monaco-editor/react'),
            // 串行保证语言包先于 monaco 主包求值
            loadMonacoNlsZhCn().then(() => import('monaco-editor')),
        ]).then(async ([monacoReact, monaco]) => {
            monacoReact.loader.config({ monaco });
            await configureJsonLanguageDefaults();
            return {
                DiffEditorComponent: monacoReact.DiffEditor,
                EditorComponent: monacoReact.default,
                monaco,
            };
        });
    }

    return monacoLoaderPromise;
};
