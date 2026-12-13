# Encore — Event Ticket Booking System

A full-stack event ticket booking application built for the Incubyte TDD Kata. It provides JWT authentication, role-based event administration, event discovery, ticket booking, booking history and cancellation. The backend persists data in SQLite; booking and cancellation operations use database transactions so seat counts and booking records change together.

## Technology

- **Backend:** Node.js, TypeScript, Express, SQLite (`better-sqlite3`), Zod validation, bcrypt password hashing, JWT.
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, responsive custom styling, Lucide icons.
- **Tests:** Vitest and Supertest.

## Requirements

- Node.js 20 or newer and npm.
- Git.

## Run locally

Open two terminals from the repository root.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env`. Set a long random `JWT_SECRET` and a private admin password. The configured admin account is created on first server startup if it does not already exist. The default database path is `backend/data/events.sqlite` and the directory is created automatically.

```bash
npm run dev
```

API runs at `http://localhost:4000`. Health check: `GET http://localhost:4000/api/health`.

### 2. Frontend

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend calls `http://localhost:4000/api` by default. Event discovery supports combined filters for event name/venue/category, category, date range and ticket-price range. The admin event-management screen supports create, edit, delete and adding seats. To change the API URL, create `frontend/.env` with `VITE_API_URL=http://localhost:4000/api`.

### Admin login

Use the `ADMIN_EMAIL` and `ADMIN_PASSWORD` values configured in `backend/.env`. Normal registrations always receive the `user` role; users cannot self-assign administrator privileges.

## API reference

All routes except registration, login and health require `Authorization: Bearer <JWT>` where indicated. Event list/search and booking routes require an authenticated user. Event creation, update, deletion and adding seats require an admin.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register user |
| POST | `/api/auth/login` | Public | Login and receive JWT |
| GET | `/api/health` | Public | Health check |
| GET | `/api/events` | User | List upcoming events |
| GET | `/api/events/search` | User | Search/filter events |
| POST | `/api/events` | Admin | Create event |
| PUT | `/api/events/:id` | Admin | Update event |
| DELETE | `/api/events/:id` | Admin | Delete event |
| POST | `/api/events/:id/book` | User | Book `{ "tickets": 2 }` |
| POST | `/api/events/:id/add-seats` | Admin | Add `{ "seats": 50 }` |
| GET | `/api/bookings/me` | User | List own bookings |
| POST | `/api/bookings/:id/cancel` | Owner | Cancel own booking |

Search query parameters: `q` (name, venue or category), `category`, `from`, `to`, `minPrice`, `maxPrice`. Dates should be ISO date/time strings. Invalid price ranges return HTTP 400.

### Event payload

```json
{
  "event_code": "JAZZ-001",
  "name": "Jazz Night",
  "venue": "City Hall",
  "category": "concert",
  "starts_at": "2027-01-20T18:30:00.000Z",
  "ticket_price": 799,
  "seats_available": 120
}
```

## Business rules implemented

1. Event codes are unique; duplicate create/update attempts return HTTP 409.
2. Ticket count must be an integer of at least one and cannot exceed available seats.
3. Booking is rejected once an event has started or passed.
4. A successful booking stores user, event, ticket count, total price, timestamp and `confirmed` status. Total price uses the event price at booking time.
5. Cancellation is restricted to the booking owner and is allowed only before the event starts. It marks the booking `cancelled`, restores seats and cannot be repeated.
6. Booking/cancellation use SQLite transactions to prevent partial updates.
7. Admin routes are protected by role-based middleware. Passwords are stored as bcrypt hashes.
8. Events with existing booking records cannot be deleted; the API returns HTTP 409 to preserve booking history. Events without bookings can be deleted by an admin.

## Tests

```bash
cd backend
npm test
```

The automated API suite covers authentication, role protection, event creation/update/deletion, duplicate event codes, event search, valid booking, invalid ticket quantities, seat availability, booking history, cancellation, ownership and admin seat additions. Events with booking history are retained; deletion returns HTTP 409 to avoid removing booking records. Vitest writes a coverage report to `backend/coverage/`.

See [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) for the execution record. Run the suite in your environment and update the report with the actual output before submission; do not claim tests passed unless you have run them.

## Project structure

```text
backend/
  src/       Express app, auth middleware, SQLite schema/connection, server entry
  tests/     API integration tests
frontend/
  src/       React SPA, API client, styling
  index.html
prompts/     Original AI conversation exports required by the assessment
screenshots/ Add genuine screenshots of the running application here
 docs/       Test report and submission checklist
```

## Screenshots

Add screenshots captured from your running application to `screenshots/` and embed them here before submission. Suggested captures: sign-in, event discovery, booking confirmation/history and admin event management. No fabricated screenshots are included.

## My AI Usage

**Tool used:** ChatGPT (OpenAI).

**How it was used:** ChatGPT was used as a development assistant to interpret the supplied assessment, propose a minimal project structure and implementation approach, generate initial backend/frontend scaffolding, draft API integration tests, and help prepare setup and submission documentation. The generated code should be reviewed, run and understood by the candidate before submission. Any debugging or changes made after generation should be reflected honestly in the final commit descriptions.

**Reflection:** AI assistance accelerated project setup and helped turn the written requirements into an implementation checklist. It is not a substitute for verification: I remain responsible for validating the business rules, running the test suite, checking the user experience, reviewing generated code and explaining the design decisions during the interview.

## Git and AI co-authorship

The assessment asks for a fresh repository and AI co-author trailers on commits that use AI-generated work. Use a trailer at the end of each relevant commit message, separated from the body by a blank line:

```text
Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

Example:

```bash
git add .
git commit -m "feat: implement event booking workflow" -m "Add transactional booking, cancellation and API tests." -m "Co-authored-by: ChatGPT <AI@users.noreply.github.com>"
```

Use truthful commit messages. Do not manufacture a historical TDD sequence after the implementation has already been generated. If you continue development, write a failing test first, implement the behaviour, then refactor and commit those real steps separately.

## Before submission

- [ ] Run backend tests and retain the actual test output/report.
- [ ] Run `npm run build` in backend and frontend.
- [ ] Manually test registration, login, booking, cancellation and admin operations.
- [ ] Add genuine application screenshots under `screenshots/` and update this README.
- [ ] Put the complete, unedited ChatGPT conversation export(s) in `prompts/`. Do not submit a summary in place of the original history. Redact only credentials, personal information and local file paths as allowed by the assessment.
- [ ] Replace the sample admin password and JWT secret; never commit `.env` or database files containing real user data.
- [ ] Create a new public repository, push the project and verify the link, or create and verify a Git bundle.
