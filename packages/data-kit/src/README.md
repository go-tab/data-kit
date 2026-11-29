# Data Kit Source

`packages/data-kit/src` is the source directory for `@go-table/data-kit`.

`@go-table/admin` resolves `@go-table/data-kit*` directly to this source tree through local TypeScript and Vite aliases, so there is no duplicated mirror under `@go-table/admin`.

Typical workflow:

1. Edit `packages/data-kit/src`
2. Run `pnpm --filter @go-table/admin check` or `pnpm --filter @go-table/admin build`
3. If you want to validate the standalone package build too, run `pnpm --filter @go-table/data-kit build`
