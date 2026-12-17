# Fixture area map

| Path pattern | Areas | Notes |
|---|---|---|
| `packages/domain/src/money/**` | FULL | Foundation |
| `packages/domain/src/charity/**` | CHR | Adds DASH |
| `apps/server/src/query/**` | XC, PERF | Shared query layer |
| `apps/server/src/db/schema/**` | FULL | Schema |
| `apps/web/src/features/<area>/**` | the matching area | `dashboard`=DASH, `charity`=CHR |
| `docs/**` | docs check only | Plus the tag index check |
| anything else | FULL | Unmapped paths are never skipped |
