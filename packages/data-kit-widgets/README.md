# @go-table/data-kit-widgets

Reusable SQL data-source widgets built on top of `@go-table/data-kit`.

This package is the home for generic data-backed UI pieces. Keep domain-specific
pages and presets, such as quality-board layouts, outside this package.

## Current exports

- `DataSourceButtonSelect`
- `DataSourceDropdownSelect`
- `TableDataSource`
- `VTableDataSource`

## Planned migration targets

- `IndicatorCard`
- `EchartsPhoto`

## Host requirements

The host app must configure `@go-table/data-kit` first:

- wrap the app with `DataSourceAdaptersProvider`
- provide app, board-runtime, and service adapters
- import `@go-table/data-kit/style.css` if the editor or selector UI is used
- import `@go-table/data-kit-widgets/style.css` if table widgets are used

SQL source event scripts are executed only when the host explicitly provides
`app.runSqlSourceEventScript` through `DataSourceAdaptersProvider`. Public or
multi-tenant hosts should normally leave that runner unset.

See:

- `packages/data-kit/docs/host-integration.md`
- `packages/data-kit/docs/package-publishing.md`

## Package imports

```ts
import { DataSourceButtonSelect } from '@go-table/data-kit-widgets/controls';
import { TableDataSource, VTableDataSource } from '@go-table/data-kit-widgets/table';
```

The root entry also re-exports the current public widgets:

```ts
import { DataSourceDropdownSelect, TableDataSource } from '@go-table/data-kit-widgets';
```

## Publishing model

Keep `@go-table/data-kit`, `@go-table/data-kit-widgets`, and future companion packages in
one monorepo. Publish them as separate scoped packages from the same repository
so consumers can discover the ecosystem without jumping across repos.

Recommended private registry setup:

```ini
@go-table:registry=https://npm.example.com/repository/npm-private/
//npm.example.com/repository/npm-private/:_authToken=${NPM_TOKEN}
```

Useful release commands:

```bash
pnpm --filter @go-table/data-kit build
pnpm --filter @go-table/data-kit-widgets build
pnpm --filter @go-table/data-kit pack --pack-destination output
pnpm --filter @go-table/data-kit-widgets pack --pack-destination output
pnpm --filter @go-table/data-kit publish --no-git-checks
pnpm --filter @go-table/data-kit-widgets publish --no-git-checks
```

For public npm, keep `publishConfig.access=public`. For a company registry, add
`publishConfig.registry` to each published package or provide the scoped registry
through CI `.npmrc`.

## Build flow

```bash
pnpm --filter @go-table/data-kit-widgets build
```

To create a local tarball:

```bash
pnpm --filter @go-table/data-kit-widgets run pack:local
```

The generated package file is written to:

- `packages/data-kit-widgets/output/*.tgz`
