# Test Report

**Project:** Encore — Event Ticket Booking System  
**Framework:** Vitest + Supertest  
**Test file:** `backend/tests/api.test.ts`

## Coverage intent

| Area | Scenarios |
|---|---|
| Authentication | Duplicate registration; invalid login; protected route |
| Authorization | User blocked from admin event creation and seat additions |
| Events | Duplicate event code; search by name/category |
| Booking | Successful booking; total-price snapshot; seat decrement |
| Validation | Zero, fractional and over-capacity ticket counts rejected without seat mutation |
| Booking history | Current user's booking list |
| Cancellation | Successful cancellation; seat restoration; repeat cancellation rejected |
| Ownership | Another user cannot cancel the booking |

## Execution record

This file is a report template until the commands below have been run in the target environment. Record the real date, command output, test count, pass/fail count and coverage here. Do not mark the suite as passing based only on the presence of test source files.

```bash
cd backend
npm install
npm test
```

## Result

- Status: Not yet executed in the delivery environment.
- Test count: Fill from Vitest output.
- Passed / failed: Fill from Vitest output.
- Coverage: Fill from Vitest output and `backend/coverage/index.html`.
