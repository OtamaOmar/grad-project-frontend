# Mock API

> **Test fixtures only.** The app has no mock data and never loads this folder; `src/test/setup.js` routes tests here.

In tests, every call made through `services/http.js` that has a handler here is answered from
these fixtures, with 150–450 ms of fake latency.

## Sign in

Every mock account uses the password `password`.

| Role        | Username      |
| ----------- | ------------- |
| Admin       | `admin`       |
| Coordinator | `coordinator` |
| Student     | `student`     |
| Advisor     | `advisor`     |

## Layout

```text
mocks/
├── server.js        # Matches METHOD + path to a handler (do not edit per feature)
├── errors.js        # mockError(status, code, message, details)
├── session.js       # Mock session (stands in for the httpOnly cookie) + requireRole()
├── utils.js         # listResponse(), findOr404(), requireFields(), nextId(), now()
├── data/            # Fixtures. Shared ones below; feature-specific ones next to them
│   ├── reference.js # bylaws, programs, tracks, terms, standing, grade scales, credit limits, data gaps
│   ├── courses.js   # courses, components, requisites, placements, CLASS_SIZES
│   ├── people.js    # students, app users, advisor assignments
│   ├── records.js   # enrollments (generated), academicSummary()
│   └── forecasts.js # forecast runs, offering_forecast rows, evidence, decisions
└── handlers/        # One file per resource; every file is auto-registered
```

## Conventions

- **Field names are database columns** (`snake_case`), as the Node API returns them. Enum values
  are codes (`active`, `old_cs`, `lecture`), never display text; the UI translates them.
- **Paths are relative to `VITE_API_URL`** (which ends in `/api`): the contract's
  `GET /api/forecast-runs` is `path: "/forecast-runs"` here.
- **Contract endpoints** (docs/api-contract.md) use the contract's exact path and shape.
  Anything else (admin, student academic views, advisor) is a **proposal**: say so in the
  handler file's header comment so the backend team can review it.
- **Lists** return `{ items, total, page, page_size }` via `listResponse()` and accept
  `q`, `sort` (`field` / `-field`), `page`, `page_size`, plus filters.
- **Auth**: call `requireRole("admin")` etc. first, so 401/403 behave like the real API.
- **Errors**: `throw mockError(400, "VALIDATION_ERROR", "…", { fields: { name: "required" } })`.
- **Writes** mutate the in-memory arrays, so a change shows up on the next read until reload.
- Data must be **deterministic** (no `Math.random()` at module load without a seed).
- Pages never import from `mocks/`; they call `services/api/*`.

### Coordinator forecasts

The forecast UI uses the checked-in term-scoped run list, run creation, and course
forecast routes. Run detail links carry `termId`. Older run-ID-only links resolve
against term-scoped lists, so the UI needs neither a run-header endpoint nor the
existing mock-only cross-term listing extension.

The Coordinator dashboard, term options, and section list/detail routes are
existing mock proposals pending backend confirmation. Their service calls stay on
the mock transport and are unavailable in production mode. Generated mock runs and
aggregate evidence are restored from tab-scoped session storage on refresh.
They remain synthetic and are not shared across browser sessions.

### Coordinator decisions and management

Offering decision reads and writes use the checked-in contract. Decision history,
bylaw comparison and study-plan baseline reads remain mock proposals. The mock
course-rule read includes component metadata for courses without forecast rows.
Contextual explanation requests (forecast/course/term and decision identifiers)
are mock-only until the explanation request schema is agreed. Mock answers are
localized summaries of stored records and do not use an AI backend. Mock decision
changes and their audit events are restored from tab-scoped session storage.

### Advisor

The six read-only screens use the five existing Phase 2 proposal reads in mock
mode. The offering list also returns term options and separate bylaw headcounts
for the planning matrix. Student overview and remaining-course reads return
403 for unknown or unassigned student IDs. Advisor services do not send these
proposed paths to a production backend.
