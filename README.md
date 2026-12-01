# Grad Project Frontend

Frontend for an AI-powered university course offering and academic planning system.

The application provides interfaces for:

* Students
* Advisors
* Coordinators
* Admins (reference data; runs on the real backend API)

It supports academic planning, course offerings, recommendations, notifications, and related university workflows.

## Tech Stack

* **React**
* **Vite**
* **JavaScript**
* **Tailwind CSS v4**
* **React Router**
* **TanStack Query** (server state)
* **i18next** (English / Arabic, RTL)
* **ESLint**
* **Prettier**

## Project Structure

```text
grad-project-frontend/
├── Grad_Designs/               # UI designs per role (screen.png + code.html, light & dark)
├── docs/                       # API contract, DB design, forecast I/O, project plan
├── src/
│   ├── assets/                 # Static assets
│   ├── components/
│   │   ├── common/             # App-level pieces (page placeholder, loaders, error boundary)
│   │   └── ui/                 # Reusable design-system components (Button, Card, Table…)
│   ├── config/                 # env, roles, per-role navigation
│   ├── features/               # Feature modules (logic + feature components), e.g. auth, admin/users
│   ├── hooks/                  # Shared hooks (useTheme, useLanguage, useDocumentTitle)
│   ├── i18n/
│   │   ├── index.js            # i18next setup, auto-loads every locale file
│   │   └── locales/{en,ar}/    # One JSON per namespace; same file name in both languages
│   ├── layouts/                # RootLayout, PublicLayout, AppLayout (role shell)
│   ├── pages/                  # One file per routed screen
│   │   ├── public/             # Landing, login, advisor sign up, password reset
│   │   ├── shared/             # Notifications, help, profile (any signed-in role)
│   │   ├── admin/ coordinator/ student/ advisor/
│   │   └── errors/             # 404, 403, session expired
│   ├── routes/
│   │   ├── paths.js            # Every URL in the app — import from here
│   │   ├── router.jsx          # Route tree
│   │   └── <role>Routes.js     # Lazy-loaded routes per role
│   ├── services/
│   │   ├── http.js             # The only place that talks to the network (or mocks)
│   │   ├── ApiError.js         # Error type every failed call throws
│   │   ├── queryClient.js      # TanStack Query defaults
│   │   └── api/                # One module per backend resource
│   ├── utils/                  # Formatting (numbers/dates per locale), cn()
│   ├── App.jsx                 # Providers + router
│   ├── main.jsx
│   └── index.css               # Tailwind + design tokens (light/dark)
└── …config files
```

### Routing

| Area | Base path | Owner |
|---|---|---|
| Public | `/`, `/login`, `/signup`, `/forgot-password`, `/reset-password` | Hamza |
| Shared | `/notifications`, `/help`, `/profile` | Hamza |
| Student | `/student/*` | Hamza |
| Coordinator | `/coordinator/*` | Abdelrahman |
| Advisor | `/advisor/*` | Abdelrahman |
| Admin | `/admin/*` | Omar |

All paths live in `src/routes/paths.js`. All 47 pages are built; none is a placeholder.

### How a page gets data

```text
Page → feature hook (TanStack Query) → services/api/<resource>.js → services/http.js → Node API
```

Pages never call `fetch` directly. **The app has no mock data**: every page reads the real
backend, so run the backend (`grad-project-backend`) next to the frontend.

A call the backend does not serve yet fails at once with `NOT_WIRED`, and the page shows
"Not connected yet" (the `NOT_WIRED` list in `src/services/http.js`). That list is exactly
what is still unwired:

| Call | Waits for |
|---|---|
| `/auth/forgot-password`, `/auth/verify-reset-token`, `/auth/reset-password` | An email delivery decision |
| `/notifications/*` | A notifications backend (the header shows no badge) |
| `/help` | A help backend |
| `/courses/:id/rules` | Backend B (Ayman) |
| `/explanations` | The FastAPI AI service |

Remove a line from the list when its route is built. Every call and its backend status is in
the backend repo's `docs/frontend-api-inventory.md`.

Students sign in on the Student tab with their university ID alone (`/auth/student-login`);
there is no student password signup. Advisors can create an account at `/signup/advisor`; a
coordinator or admin then assigns their students on the Advisor assignments page. Signing out
goes to the landing page.

**Tests** never call the network: `src/test/setup.js` answers API calls from the fixtures in
`src/test/mockApi` (test-only; the app never loads them). A test can send chosen paths to a
stubbed `fetch` with `env.useMocks = false` or `env.realApiPaths`.

### Language and theme

* Every user-facing string goes through `t()` with a key in `src/i18n/locales/en/*.json` **and**
  the same key in `ar/*.json`.
* Arabic switches the document to `dir="rtl"`. Use logical Tailwind classes (`ms-*`, `me-*`,
  `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`) instead of `ml/mr/pl/pr/left/right`.
* Colors come from design tokens (`bg-surface`, `text-on-surface`, `bg-primary`…), never raw hex,
  so light and dark mode both work.

## Setup

Clone the repository and run:

```bash
npm install
cp .env.example .env
```

## Environment Variables

Create a local `.env` file based on `.env.example`.

Example:

```env
VITE_API_URL=http://localhost:3000/api
```

Open the app at `http://localhost:5173`, not `127.0.0.1`: the session cookie only works on
`localhost` (the dev server redirects).

> **Note:** Vite exposes variables prefixed with `VITE_` to the client. Never store secrets or private credentials in `VITE_*` environment variables.

## Development

Start the development server:

```bash
npm run dev
```

Build the application for production:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

Run the tests (Vitest + Testing Library, also run in CI):

```bash
npm test
```

Run ESLint:

```bash
npm run lint
```

Format the project:

```bash
npm run format
```

Check formatting without modifying files:

```bash
npm run format:check
```

## React + Vite

This project is built with React and Vite, providing a fast development environment with Hot Module Replacement (HMR).

The official React Vite plugins include:

* `@vitejs/plugin-react` — uses Oxc
* `@vitejs/plugin-react-swc` — uses SWC

The project currently uses JavaScript rather than TypeScript.

## React Compiler

The React Compiler is **not enabled** at this stage.

It can be introduced later if the project requires it and its development/build performance impact is acceptable.

## Tailwind CSS

The project uses **Tailwind CSS v4** for styling.

Tailwind is integrated with Vite through:

```text
@tailwindcss/vite
```

## Application Architecture

The frontend communicates with the Node.js backend through the configured API URL.

```text
┌─────────────────────────┐
│      React Frontend     │
│                         │
│  Pages / Components     │
│  Features / Services    │
└────────────┬────────────┘
             │
             │ HTTP API
             ▼
┌─────────────────────────┐
│    Node.js Backend      │
│        Express          │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│   Python AI / LLM       │
│        FastAPI          │
└─────────────────────────┘
```

## Development Guidelines

* Use JavaScript, not TypeScript.
* Keep reusable components inside `components/`.
* Keep feature-specific logic inside `features/`.
* Keep API communication inside `services/`.
* Keep shared React hooks inside `hooks/`.
* Keep routing configuration inside `routes/`.
* Avoid adding dependencies unless they are actually required.
* Keep secrets and private credentials out of the frontend.

## Status

🚧 **Under Development**

Every page is built. Admin pages run on the real API; other pages use mocks unless opted in. Coordinator
forecast pages switch from mocks once the forecast engine API is merged. Advisor pages are Phase 2
and stay on mocks.

## License

This project is developed as part of a university graduation project.
