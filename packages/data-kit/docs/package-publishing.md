# Data Kit Package Publishing

This repository should stay as one monorepo for the Data Kit family:

- `@go-table/data-kit`
- `@go-table/data-kit-widgets`
- future packages such as templates, business-page kits, or adapters

Publish each package separately under the same npm scope. Consumers install the
packages they need, while documentation and source stay discoverable in one
repository.

## Recommended Package Split

- `@go-table/data-kit`: core adapters, hooks, selectors, SQL editor, OpenAPI contract.
- `@go-table/data-kit-widgets`: reusable data-backed widgets such as selectors,
  tables, charts, and indicator cards.
- `@go-table/data-kit-templates`: optional future package for business templates or
  page-level compositions that are more opinionated than generic widgets.

Keep app-specific admin pages in `@go-table/admin` until their inputs, routes,
layout contracts, and business SQL presets are stable enough to publish as
templates.

## Registry Setup

For public npm, scoped public packages need `--access public` on first publish
or `publishConfig.access=public` in `package.json`.

For a company npm registry, prefer a scoped `.npmrc`:

```ini
@go-table:registry=https://npm.example.com/repository/npm-private/
//npm.example.com/repository/npm-private/:_authToken=${NPM_TOKEN}
```

Alternatively, set `publishConfig.registry` per package if all packages always
publish to the same registry.

## Local Release Checks

Run builds before packing or publishing:

```bash
pnpm --filter @go-table/data-kit build
pnpm --filter @go-table/data-kit-widgets build
```

Create local tarballs for smoke testing:

```bash
pnpm --filter @go-table/data-kit pack --pack-destination output
pnpm --filter @go-table/data-kit-widgets pack --pack-destination output
```

Install the generated tarball in a separate host app and verify:

- `DataSourceAdaptersProvider` is configured.
- `@go-table/data-kit/style.css` is imported when editor or selector UI is used.
- peer dependencies such as React, antd, i18next, and VTable are present.

## Publishing Commands

Publish individual packages:

```bash
pnpm --filter @go-table/data-kit publish --no-git-checks
pnpm --filter @go-table/data-kit-widgets publish --no-git-checks
```

Or publish all unpublished workspace packages:

```bash
pnpm -r publish --no-git-checks
```

Use recursive publishing carefully. Confirm package versions and changelogs
first so internal packages are not published accidentally.

## GitHub Actions Shape

Use a manual `workflow_dispatch` release job first. It should:

1. Check out the repo.
2. Set up Node and registry auth.
3. Install with `pnpm install --frozen-lockfile`.
4. Build the package family.
5. Publish selected packages.

For npmjs, store the publish token as `NPM_TOKEN`. For GitHub Packages, use
`https://npm.pkg.github.com` and configure the package scope.

## Page Extraction Guidance

Admin pages should not move into `@go-table/data-kit-widgets` directly. Split them
in this order:

1. Move generic widgets into `@go-table/data-kit-widgets`.
2. Move reusable layout sections and page blocks into a template package.
3. Keep concrete business pages in admin until they can be configured by props,
   route contracts, SQL preset registries, and OpenAPI-backed services.

This avoids making consumers install a full admin app just to use a data-source
table, chart, or selector.
