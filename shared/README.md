# shared/

Cross-cutting contracts shared conceptually between backend and frontend.

In this prototype the canonical enums/constants live in two mirrored files
(kept intentionally small and in sync):

- Backend: [`backend/app/core/constants.py`](../backend/app/core/constants.py)
- Frontend: [`apps/web/src/lib/constants.ts`](../apps/web/src/lib/constants.ts)

When extracting the three interfaces into separate deployables, promote these
into a published shared package (e.g. `@aegis/shared`) consumed by each app.
