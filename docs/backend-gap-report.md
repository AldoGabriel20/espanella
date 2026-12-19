# API contract gaps

Living list of frontend↔backend mismatches. Update this file **and** `src/lib/api/schemas.ts` in the same change as any backend response-shape change (X-12).

Last reviewed: 2026-08-30

---

## Open

| Gap | Status | Notes |
|---|---|---|
| Domain JSON is PascalCase; auth/invoice DTOs are snake_case | Deferred (X-11, P3) | Adapter in `src/lib/api/adapters.ts` is the containment. Do not add `json` tags until a second consumer appears or tags are being added anyway. |

---

## Closed

| Gap | Closed by |
|---|---|
| Order `user_id` / ownership | Already in both repos |
| Pagination envelope `{ data, total, limit, offset }` | Already in both repos |
| Item `price` | Already in both repos |
| `GET /admin/summary` | Already in both repos |
| Notification endpoints | Already in both repos |
| Bundle member names (`ItemName`, `ItemUnit`) | X-08 |
| Serialized `AvailableStock` (may be negative) | X-09 |

---

## Definition of done for an API response change

1. Change the backend response.
2. Update the Zod schema in `src/lib/api/schemas.ts`.
3. Update the adapter if a field is added or renamed.
4. Update this table if a gap opens or closes.
5. Keep the tests in `src/tests/schemas.test.ts` and `src/tests/adapters.test.ts` green.
