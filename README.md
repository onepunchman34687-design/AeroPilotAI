# AeroPilot AI — Intelligent Flight Operations & Management System

A working airline operations platform for a **simulated** network, with an integrated AI
operations coordinator powered by Google Gemini.

> **Simulated environment.** Every airport, flight, aircraft, passenger, contact detail
> and timing in this project is fictional. Nothing here represents real-time aviation
> data or a real passenger record.

---

## What is included

| Area | Capability |
| --- | --- |
| Overview | 8 live operational metrics, flight activity charts, passenger mix, movement board, airport activity, fleet readiness, alert feed |
| Flight operations | Live board with status changes, gate reassignment, aircraft swaps, reschedules, manifest preview |
| Flight schedule | Create / edit / cancel flights, search and filter, persistent schedule |
| Passengers | Search and filter manifests, profile drawer, seat assignment, check-in and boarding control |
| Reservations | Booking creation with automatic seat allocation, cancellation, fare tracking |
| Check-in & boarding | Departure queue with per-flight boarding progress, manifest-level check-in and boarding |
| Aircraft fleet | Availability, maintenance state, utilisation, next check, status changes |
| Airport & gates | Terminals, gate inventory, live occupancy, close/reopen gates |
| Delays & alerts | Disruption board, alert centre, unread tracking, generated notices |
| Analytics | Load factor, punctuality, revenue estimate, route performance, delay analysis, fleet utilisation |
| AI assistant | Streaming Gemini chat with 12 read tools and 5 confirmation-gated action tools |
| Security | Signed sessions, scrypt password hashing, RBAC, Zod validation, rate limiting, audit logging |

## Technology

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide, Recharts, React Router
- **Backend:** Node.js, Express, TypeScript (`tsx`), Zod, express-rate-limit
- **Database:** SQLite + Prisma ORM
- **AI:** `@google/genai` with Gemini function calling (server-side only)

```
prisma/            schema + deterministic demo seed
server/src/
  index.ts         Express app, rate limits, SPA hosting
  lib/             auth, prisma, validation helpers, operations data layer
  routes/          auth, flights, passengers, reservations, fleet, ops, chat
  services/        gemini.service.ts (streaming agent + tool loop)
  tools/           registry.ts (Gemini tool declarations, guardrails, confirmations)
src/               React dashboard (12 pages, floating assistant)
```

## Prerequisites

- Node.js 20 or newer (tested on Node 24)
- npm 10+
- A Google Gemini API key for the assistant (the rest of the app works without one)

## Setup

```bash
cd aeropilot-ai
npm install

# 1. Configure the backend environment
cp .env.example .env       # then edit .env and set GEMINI_API_KEY

# 2. Create the SQLite database and load demo data
npm run setup              # prisma generate + db push + seed

# 3. Run both servers (API :5000, Vite :5173)
npm run dev
```

Open <http://127.0.0.1:5173>.

The Vite dev server proxies `/api` to `http://127.0.0.1:5000`, so the browser only ever
talks to the local backend.

### Demo accounts

| Role | Email | Password | Access |
| --- | --- | --- | --- |
| Administrator | `admin@aeropilot.ai` | `Admin@123` | Full schedule, flight, aircraft, gate and passenger control |
| Operations staff | `ops@aeropilot.ai` | `Ops@123` | Gates, check-in, boarding, status changes |
| Operations staff | `dispatch@aeropilot.ai` | `Dispatch@123` | Same as operations |

Change the passwords in **Settings** before sharing the workspace.

## Environment variables

`.env` in the project root (backend only, gitignored):

```dotenv
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-flash-latest
PORT=5000
DATABASE_URL="file:./dev.db"
AUTH_SECRET=change-me-to-a-long-random-string
```

- `GEMINI_MODEL` defaults to `gemini-flash-latest`. Any current, tool-capable Gemini
  model can be used (for example a pinned Flash generation).
- The key is read exclusively by the Express server. It is never bundled, returned by an
  API, logged or stored in the browser.
- Generate `AUTH_SECRET` with `openssl rand -hex 32`.
- Demo accounts are created by the seed; no manual user setup is required.

## Database

```bash
npm run db:generate   # prisma generate
npm run db:push       # apply the schema
npm run db:seed       # wipe + reload the demo dataset
npm run setup         # all three
```

Models: `User`, `Airport`, `Terminal`, `Gate`, `Aircraft`, `Flight`, `Passenger`,
`Reservation`, `CheckIn`, `Notification`, `ChatConversation`, `ChatMessage`,
`PendingAction`, `AuditLog`.

The seed loads 6 airports (BLR, DEL, BOM, HYD, MAA, CCU), 9 terminals, 50 gates,
6 aircraft, 28 flights spanning every status, and roughly 3,800 fictional passengers with
reservations and check-ins. Flight times are generated relative to the moment you run the
seed, so the board always looks live.

If the database was seeded on a previous day, the API falls back to the most recent day
that has flights and reports it as `operationsDate` — the dashboard is never empty.

## The AI assistant

`POST /api/chat` streams server-sent events:

```jsonc
{ "type": "start",  "conversationId": "..." }
{ "type": "status", "label": "Counting booked passengers", "tool": "get_passenger_count" }
{ "type": "token",  "text": "AI-204 ..." }
{ "type": "action", "action": { "id": "...", "summary": "...", "tool": "assign_gate" } }
{ "type": "done",   "conversationId": "...", "text": "..." }
{ "type": "error",  "message": "..." }
```

Read tools (never mutate): `get_flights`, `get_flight_details`, `get_delayed_flights`,
`get_passengers`, `get_passenger_count`, `get_available_aircraft`, `get_available_gates`,
`get_daily_operations_summary`, `search_flights`, `get_occupancy_ranking`,
`get_checkin_stats`, `get_airport_activity`.

Action tools (require a confirmation card): `update_flight_status`, `reschedule_flight`,
`assign_gate`, `assign_aircraft`, `update_checkin_status`.

Flow for a mutation:

1. Gemini calls an action tool.
2. The backend validates the arguments, checks RBAC and operational constraints, then
   stores a `PendingAction`. **Nothing has changed yet.**
3. The UI renders a confirmation card with the exact proposed change.
4. `POST /api/chat/actions/:id/confirm` executes the change, writes an `AuditLog` with
   source `AI_ASSISTANT`, raises operational notifications and appends the result to the
   conversation. `POST /api/chat/actions/:id/reject` dismisses it.

Guardrails:

- The model has no SQL and no database client; it can only call registered tools.
- System instructions forbid inventing operational values.
- Passenger contact data is never returned to the model.
- Requests are rate limited to 20/minute per client, actions expire after 30 minutes,
  and only the requesting operator (or an admin) can confirm an action.
- Aircraft in maintenance, insufficient capacity and overlapping gate/aircraft windows
  are rejected by both the REST API and the AI path.

## API surface

```
POST   /api/auth/login            GET  /api/auth/me          PATCH /api/auth/password
GET    /api/overview              GET  /api/analytics
GET    /api/flights               POST /api/flights          GET  /api/flights/options
GET    /api/flights/:id           PATCH /api/flights/:id
PATCH  /api/flights/:id/status    POST /api/flights/:id/reschedule
POST   /api/flights/:id/gate      POST /api/flights/:id/aircraft
GET    /api/passengers            GET  /api/passengers/:id   PATCH /api/passengers/:id
POST   /api/passengers/:id/checkin    POST /api/passengers/:id/boarding
GET    /api/passengers/manifest/:flightId
GET    /api/reservations          POST /api/reservations     POST /api/reservations/:id/cancel
GET    /api/aircraft              PATCH /api/aircraft/:id/status
GET    /api/airports              GET  /api/airports/activity
PATCH  /api/gates/:id/status      GET  /api/boarding-queue
GET    /api/notifications         PATCH /api/notifications/:id/read   POST /api/notifications/read-all
GET    /api/audit-logs            GET  /api/auth/users
POST   /api/chat                  GET  /api/chat/health
GET    /api/chat/conversations    GET/DELETE /api/chat/conversations/:id
POST   /api/chat/actions/:id/confirm    POST /api/chat/actions/:id/reject
```

Every endpoint except `/api/health` and `/api/auth/login` requires a bearer token.

## Verifying the build

```bash
npm run typecheck     # client + server TypeScript
npm run build         # production client bundle
curl http://127.0.0.1:5000/api/health
```

## Manual test checklist

1. Sign in as admin, open **Overview** — all eight metrics and charts render.
2. **Flight Schedule** → create a flight; it appears immediately and raises a notification.
3. Assign the same gate to two overlapping flights — the API rejects the second with a
   conflict message.
4. **Passengers** → open a profile, change the seat, check in, then board.
5. **Check-in & Boarding** → work the queue and confirm the manifest counters update.
6. **Fleet** → put an aircraft into maintenance; it can no longer be assigned.
7. **Airports** → close a gate; assignment to it is then refused.
8. **AI Assistant** with a valid key:
   - "Which flights are delayed?" → real records from `get_delayed_flights`.
   - "How many passengers are booked on AI-204?" → `get_passenger_count`.
   - "Move AI-215 to gate B3" → confirmation card, then confirm, then check the audit log.
9. Sign in as `ops@aeropilot.ai` → flight creation, reschedule and cancellation are blocked.
10. Restart the API — all changes persist in SQLite.

## Production notes

```bash
npm run build
npm start        # serves dist/ and the API from PORT
```

Before any shared deployment: rotate the demo passwords and `AUTH_SECRET`, set a real
`GEMINI_API_KEY`, serve over HTTPS, and put the API behind a proxy with a persistent rate
limit store. The included seed is demo data only.
