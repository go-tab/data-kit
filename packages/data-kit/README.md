# @go-table/data-kit

This package is a standalone `pnpm` package for the shared `DataSource` module.

## What it contains

- The shared DataSource core types and helpers
- The selector and editor UI exports
- The adapter provider contract that lets a host app inject:
  - app message/modal APIs
  - board runtime APIs
  - datasource/query/sql services

## Host requirements

The host app should provide compatible peers:

- `react`
- `react-dom`
- `antd`
- `@ant-design/icons`
- `react-i18next`
- `i18next`
- `@tanstack/react-query`
- `@monaco-editor/react` and `monaco-editor` if the SQL editor is used

The host app must also wrap package UI with `DataSourceAdaptersProvider` and
inject app, board-runtime, and service adapters. See:

- `packages/data-kit/docs/host-integration.md`

## Backend contract

`@go-table/data-kit` does not call a backend directly. It calls the host-provided
`DataSourceServicesAdapter`.

For teams implementing a compatible backend, the HTTP contract is documented in:

- `schema/http/data-kit-adapter.openapi.yaml`
- `packages/data-kit/docs/data-kit-adapter.openapi.yaml`

The default HTTP response shape is:

```json
{
  "code": 0,
  "message": "ok",
  "data": {},
  "meta": {}
}
```

Host adapter functions should normally unwrap the envelope and return `data` to
`@go-table/data-kit`.

## Source Of Truth

The package source of truth is:

- `packages/data-kit/src`

`@go-table/admin` now resolves its `@go-table/data-kit*` imports directly to this source tree through local TypeScript and Vite aliases.

There is no longer a mirrored `DataSource` copy under `@go-table/admin`.

## Build flow

```bash
pnpm --filter @go-table/data-kit run build
```

That command emits a library build into `dist/`.

To create a local tarball that can be copied to another project:

```bash
pnpm --filter @go-table/data-kit run pack:local
```

The generated package file is written to:

- `packages/data-kit/output/*.tgz`

## Runtime Refresh Notes

When a host app saves SQL source config, there are two independent refresh concerns:

1. route/snippet lookup cache
2. row-result query cache

`@go-table/data-kit` now supports both:

- route-level SQL snippet caches can be invalidated after save
- `useSqlSourceRows` query keys include a draft signature, so config/meta/configText changes produce a new query identity

This means persisted SQL/config changes are much less likely to keep reusing stale runtime state.

It does **not** mean the package ignores built-in defaults:

- runtime draft state is still built from defaults plus persisted values
- cache invalidation solves stale reads
- merge precedence is a separate behavior concern

## Minimal Demo

A runnable integration skeleton lives in:

- `packages/data-kit/docs/host-integration.md`

Useful local checks:

```bash
pnpm --filter @go-table/data-kit run build
pnpm --filter @go-table/data-kit run pack:local
```

The integration guide shows:

- how to wrap a host app with `DataSourceAdaptersProvider`
- how to provide `app`, `boardRuntime`, and `services` adapters
- how to map backend endpoints to `DataSourceServicesAdapter`
- which values should be returned to the package after HTTP envelope unwrapping

## Adapter injection

The package exposes `DataSourceAdaptersProvider`. A host app must supply adapters for:

- `app`
- `boardRuntime`
- `services`

SQL source event scripts are disabled by default in the shared package. A host
that trusts saved scripts can explicitly provide `app.runSqlSourceEventScript`;
otherwise script text is skipped and non-script actions such as message events
remain available.

Board params exported from SQL source config are owner-scoped. A host should
register managed keys with `useRegisterManagedParams(ownerKey, keys)` and pass
the returned owner key into `syncParamsByExportFields(..., { ownerKey })`. This
keeps multiple data-source widgets from silently overwriting or clearing each
other's exported params.

The current `@go-table/admin` app-level adapter wiring stays in:

- `packages/gobi/admin/src/Common/DataSourceAppProvider.tsx`
