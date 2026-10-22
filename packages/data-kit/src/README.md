# Data Kit Source

`packages/data-kit/src` is the source directory for `@gobi/data-kit`.

`@gobi/admin` resolves `@gobi/data-kit*` directly to this source tree through local TypeScript and Vite aliases, so there is no duplicated mirror under `@gobi/admin`.

Typical workflow:

1. Edit `packages/data-kit/src`
2. Run `pnpm --filter @gobi/admin check` or `pnpm --filter @gobi/admin build`
3. If you want to validate the standalone package build too, run `pnpm --filter @gobi/data-kit build`
