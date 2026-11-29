# @go-table/data-kit Host Integration

`@go-table/data-kit` is a browser React package for SQL-backed data source UI.
It does not own HTTP, auth, routing, or database execution by itself. A host
application wires those capabilities through `DataSourceAdaptersProvider`.

## Backend Contract

The backend-facing HTTP contract lives at:

- `schema/http/data-kit-adapter.openapi.yaml`
- `packages/data-kit/docs/data-kit-adapter.openapi.yaml`

That OpenAPI file documents the endpoints used by the default Go-Table1 host:

- `GET /datasources`
- `GET /topics`
- `GET /sqls?summary=1`
- `GET /sqls/{id}`
- `GET /sqls/lookup?route=...`
- `GET /sqls/public-lookup?route=...`
- `POST /sqls`
- `PUT /sqls/{id}`
- `POST /query/preview`
- `POST /query`
- `POST /data/{route}`

The package does not require a Go backend. Any backend can be used if the host
adapter functions return the same shapes to the package.

## Envelope vs Adapter Return Values

The HTTP layer normally returns this envelope:

```json
{
  "code": 0,
  "message": "ok",
  "data": [],
  "meta": {}
}
```

The `DataSourceServicesAdapter` functions should usually return the unwrapped
`data` value, not the whole envelope.

For example:

```ts
async function requestData<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  const body = await response.json();
  if (!response.ok || (body.code !== 0 && body.code !== '0' && body.code !== 'ok')) {
    throw body;
  }
  return body.data as T;
}
```

## Required Service Adapter

The minimum service adapter for the editor and SQL-backed selectors is:

```ts
import type { DataSourceAdapterOverrides } from '@go-table/data-kit';

const API_BASE = '/go-table1/v2/api';

const services: DataSourceAdapterOverrides['services'] = {
  apiBase: API_BASE,
  listDatasources: () => requestData('/datasources'),
  listTopics: () => requestData('/topics'),
  listSQLSummaries: () => requestData('/sqls?summary=1'),
  getSQL: (id) => requestData(`/sqls/${id}`),
  lookupSQLByRoute: (route) => requestData(`/sqls/lookup?route=${encodeURIComponent(route)}`),
  lookupPublicSQLByRoute: (route) =>
    requestData(`/sqls/public-lookup?route=${encodeURIComponent(route)}`),
  createSQL: (payload) =>
    requestData('/sqls', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSQL: (id, payload) =>
    requestData(`/sqls/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  previewSQL: (payload) =>
    requestData('/query/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runQuery: (payload) =>
    requestData('/query', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runQueryByRoute: (route, payload = {}) =>
    requestData(`/data/${String(route).replace(/^\/+/, '')}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
```

## Full Provider Skeleton

```tsx
import React from 'react';
import { App, message } from 'antd';
import {
  DataSourceAdaptersProvider,
  type DataSourceAdapterOverrides,
} from '@go-table/data-kit';
import '@go-table/data-kit/style.css';

const emptyBoardParams: Record<string, unknown> = {};

export function DataKitHostProvider({ children }: { children: React.ReactNode }) {
  const { modal } = App.useApp();

  const adapters = React.useMemo<DataSourceAdapterOverrides>(
    () => ({
      app: {
        getMessage: () => message,
        useMessage: () => message,
        useModal: () => modal,
      },
      boardRuntime: {
        boardApi: {
          getParam: (key) => emptyBoardParams[key],
          getParams: () => ({ ...emptyBoardParams }),
          removeParams: () => {},
          setParam: () => {},
          setParams: () => {},
        },
        syncParamsByExportFields: (_exportFields, _payload, options) => {
          // Hosts should only sync export fields when options.ownerKey was
          // returned by useRegisterManagedParams for the current component.
          if (!options?.ownerKey) {
            return;
          }
        },
        useRegisterManagedParams: (ownerKey) => ownerKey,
        useResolvedParams: (params = {}) => params,
        useRuntimeMode: () => ({ editingEnabled: true, mode: 'edit' }),
      },
      services,
    }),
    [modal],
  );

  return <DataSourceAdaptersProvider adapters={adapters}>{children}</DataSourceAdaptersProvider>;
}
```

## SQL Source Event Scripts

Saved SQL source event scripts are opt-in. `@go-table/data-kit` does not execute
script text by itself. If a trusted host application wants to keep script-based
events, it must provide `app.runSqlSourceEventScript`:

```ts
const adapters: DataSourceAdapterOverrides = {
  app: {
    getMessage: () => message,
    runSqlSourceEventScript: async ({ board, context, message, script }) => {
      // Only enable this for trusted script authors.
      // eslint-disable-next-line no-new-func
      const runner = new Function('context', 'message', 'board', script);
      await Promise.resolve(runner(context, message, board));
    },
    useMessage: () => message,
    useModal: () => modal,
  },
  boardRuntime,
  services,
};
```

For public scaffolds or multi-tenant hosts, prefer leaving this function
undefined and using configured actions such as message events instead of raw JS.

## Managed Board Params

SQL-backed selectors and widgets can export row fields into board params via
`meta.config.exportFields`. A host must treat those exported params as managed
component state:

- `useRegisterManagedParams(ownerKey, keys)` should register the exact param
  keys owned by one mounted component instance and return the runtime owner key.
- `syncParamsByExportFields(exportFields, payload, { ownerKey })` should refuse
  to write when `ownerKey` is missing or when the target key belongs to another
  owner.
- Missing payload fields should not clear params by default. Clear only when the
  field config or sync options explicitly set `clearOnMissing: true`.

This prevents two widgets that both export names such as `factory`, `id`, or
`selected_row` from silently overwriting each other. Use stable owner bases such
as a route, section id, or widget id, and let the host append a runtime instance
suffix when the same owner base is mounted more than once.

## Adapter Function Summary

| Adapter function | Backend endpoint | Return value passed to data-kit |
| --- | --- | --- |
| `listDatasources` | `GET /datasources` | `DataSource[]` |
| `listTopics` | `GET /topics` | `Topic[]` |
| `listSQLSummaries` | `GET /sqls?summary=1` | `SQLSnippetSummary[]` |
| `getSQL` | `GET /sqls/{id}` | `SQLSnippet` |
| `lookupSQLByRoute` | `GET /sqls/lookup?route=...` | `SQLSnippet` |
| `lookupPublicSQLByRoute` | `GET /sqls/public-lookup?route=...` | `PublicSQLSnippet` |

Release mode only uses `lookupPublicSQLByRoute`. If the host does not provide it,
data-kit treats the snippet as unavailable and never falls back to the private
`lookupSQLByRoute` endpoint. The public response excludes SQL text and datasource
IDs, and only contains whitelisted rendering metadata with sensitive values
redacted.
| `createSQL` | `POST /sqls` | created `SQLSnippet` |
| `updateSQL` | `PUT /sqls/{id}` | update result |
| `previewSQL` | `POST /query/preview` | `{ sql: string }` |
| `runQuery` | `POST /query` | row array or `{ columns, rows }` |
| `runQueryByRoute` | `POST /data/{route}` | row array |

## Runtime Notes

- Import `@go-table/data-kit/style.css` once in the host application.
- SQL editor components use browser APIs such as `window` and `document`; SSR
  apps should load them client-side.
- `@monaco-editor/react` and `monaco-editor` are optional peer dependencies.
  They are only needed when the SQL editor UI is used.
- `api_route` values are stored without a leading slash by convention.
- SQL parameter placeholders use `${para.name}` in SQL text and receive values
  from the `para` object.
