# Test Report

**Project:** Encore — Event Ticket Booking System  
**Framework:** Vitest + Supertest  
**Test file:** `backend/tests/api.test.ts`

## Last verified backend test execution

The original backend suite was run locally on Windows with the following result before the additional update/delete cases in the current patch were added:

```text
Test Files  1 passed (1)
Tests       13 passed (13)
Duration    17.53s

Coverage:
All files  Statements 69.81%  Branches 54.19%  Functions 76%  Lines 85.43%
app.ts     Statements 70.16%  Branches 56.75%  Functions 75%  Lines 88.75%
auth.ts    Statements 88.23%  Branches 75%     Functions 100% Lines 91.66%
db.ts      Statements 42.85%  Branches 16.66%  Functions 0%   Lines 54.54%
```

Command:

```powershell
cd backend
npm test
```

## New tests added in this update — execution pending

- Admin can update an event; non-admin update is rejected.
- Updating an event to a duplicate event code is rejected.
- Admin can delete an event with no booking history; non-admin deletion is rejected.
- Deleting an event with booking history is rejected with HTTP 409 so booking records are preserved.

Rerun `npm test` and replace the test count and coverage above with the latest actual output before submission.

## Remaining verification

- Backend TypeScript production build: rerun after adding the `@types/bcryptjs` development dependency.
- Frontend production build: run `npm run build` in `frontend`.
- Manually verify all frontend search filters and admin edit/delete/add-seat controls after integrating the updated files.

Do not mark these remaining items complete until the commands and manual checks have actually passed in the target environment.

