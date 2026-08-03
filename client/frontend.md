# Claims Management Platform — Frontend Blueprint

Same format as the backend blueprint: a planning document, not code. It gives
you the flow, the folder structure, a proper design system (typography +
color, called out explicitly since that's the point of this pass), coding
standards, and one generation prompt per file.

Build in the order listed. Design tokens (Section 3) come before any
component work — every component references those tokens, never a raw hex
code or a hardcoded font name, so get that file right first.

---

## 1. System Flow

### 1.1 App boot flow

```
Browser loads the app
  → main.jsx mounts: QueryClientProvider → BrowserRouter → AuthProvider → App
  → AuthProvider checks localStorage for a saved token + user
      → found: treat the user as logged in, skip straight to their dashboard
      → not found: user is null, App renders the login route
  → App reads the current user (if any) and role, and routes accordingly
```

The token is the single source of truth for "am I logged in." Nothing else in
the app should independently decide that.

### 1.2 Login flow

```
1. User picks a role tab (Patient / Insurer) — this is a UI convenience only,
   NOT a security boundary (the backend decides the real role from the token)
2. User submits email + password
3. Frontend calls POST /api/auth/login
4. On success: store { token, user } in localStorage, update AuthContext state
5. Redirect based on user.role returned by the SERVER, not the tab the user
   picked — if they picked the wrong tab, show a clear message instead of
   silently logging them into the wrong dashboard
6. On failure: show the server's error message inline, do not guess why it failed
```

### 1.3 Every subsequent request (the part that makes auth invisible to the rest of the app)

```
Any API call goes through one shared Axios instance
  → a request interceptor reads the token from localStorage and attaches
    Authorization: Bearer <token> automatically
  → the calling code (a page, a mutation) never manually handles the header
```

This matters because it means no page component needs to know or care that
auth exists — they just call `fetchMyClaims()` and the token is already there.

### 1.4 Patient: submit a claim

```
1. Patient fills the form (name, email, amount, description, optional file)
2. On submit: build a FormData object (required because of the file), call
   the submit-claim mutation
3. While pending: disable the submit button, show a pending state
4. On success: clear the form, show a success message, invalidate the
   "my claims" query so the claims tab reflects the new submission without
   a manual refresh
5. On failure: show the server's validation message inline — never invent a
   friendlier version of a validation error, just display it
```

### 1.5 Patient: view claims

```
1. Patient switches to the "My Claims" tab
2. TanStack Query fetches GET /claims/mine (cached — switching tabs back and
   forth doesn't re-fetch unnecessarily)
3. Render: loading state → empty state (no claims yet) → table of claims
4. Each row shows status as a colored badge, not just plain text — status is
   the single most important piece of information on this screen
```

### 1.6 Insurer: dashboard + filters

```
1. Insurer lands on the dashboard, sees ALL claims by default (no filters applied)
2. Insurer sets one or more filters (status, date range, amount range) and
   clicks Apply — filters are staged in local state first, only sent to the
   server on explicit Apply, not on every keystroke
3. TanStack Query re-fetches GET /claims with the new filter params as part
   of the query key, so each distinct filter combination is cached separately
4. Reset clears both the staged filters and the applied ones
```

### 1.7 Insurer: review a claim

```
1. Insurer clicks a row → a modal opens with that claim's full detail
   (already-fetched row data is reused — no extra request needed just to open it)
2. Insurer sets status / approved amount / comments inside the modal
3. On Save: PATCH /claims/:id
4. On success: close the modal, invalidate the claims list query so the table
   reflects the decision immediately
5. On failure: keep the modal open, show the error inline, so the insurer
   doesn't lose their input
```

### 1.8 Route protection flow

```
Every dashboard route is wrapped in a guard that:
  1. If auth is still loading (checking localStorage) → render nothing yet
     (avoids a flash of the login page before we know if a token exists)
  2. If no user → redirect to /login
  3. If user exists but role doesn't match this route → redirect to /login
     (this is a UX convenience; the REAL enforcement already happened on the
     backend — the frontend guard just avoids showing a broken screen)
```

### 1.9 Loading / error / empty states — the pattern every screen follows

```
Every data-driven screen has exactly three non-happy-path states to design for,
in this order of priority:
  1. Loading — a lightweight placeholder, never a blank screen
  2. Empty — a specific, human message ("You haven't submitted any claims
     yet"), never just an empty table with headers and no rows
  3. Error — the server's actual message where available, a generic fallback
     otherwise, and never a raw stack trace or console-only failure
```

---

## 2. Folder Structure

Vite requires `index.html` at the project root and expects app source under
`src/` — that one wrapper folder is tooling convention, not a design choice,
so it stays. Everything inside it is flat and purpose-named; no extra nesting
beyond what's listed.

```
frontend/
├── index.html
├── package.json
├── vite.config.js
├── .env.example
├── .gitignore
│
└── src/
    ├── main.jsx                  # mounts the app, wires up providers
    ├── App.jsx                   # route definitions only
    ├── globals.css               # design tokens + global styles (Section 3) — the ONLY stylesheet in the app
    │
    ├── api/
    │   ├── client.js              # one shared Axios instance + token interceptor
    │   └── claims.js              # every API call as a named function
    │
    ├── context/
    │   └── AuthContext.jsx        # who's logged in, login()/logout(), nothing else
    │
    ├── components/                # reusable, presentational, no page-specific logic
    │   ├── Navbar.jsx
    │   ├── ProtectedRoute.jsx
    │   ├── StatusBadge.jsx
    │   └── ClaimReviewModal.jsx
    │
    └── pages/                     # one file per route, composes components + api calls
        ├── Login.jsx
        ├── PatientDashboard.jsx
        └── InsurerDashboard.jsx
```

**Why it's split this way:**
- **`api/`** is the only place that knows an HTTP request exists. Pages never
  call `axios` directly — they call a named function (`fetchMyClaims()`,
  `submitClaim()`) so the request shape can change later without touching a
  single page.
- **`context/`** holds exactly one concern — identity. It doesn't fetch
  claims, it doesn't know about filters. If you find yourself putting
  claim-related state in here, it belongs in a page or a query instead.
- **`components/`** are dumb and reusable on purpose — `StatusBadge` doesn't
  know what a claim is, it just colors whatever status string it's given.
  That's what makes it reusable across the patient and insurer dashboards
  without modification.
- **`pages/`** are the only files allowed to combine "fetch this data" +
  "render this layout" + "handle this user action" — that composition role is
  what a page is for for. If a component starts doing all three, it's really a page.

---

## 3. Design System — Typography & Color

This is a **claims review tool**, not a marketing site — the job of the UI is
to make status, amounts, and dates scannable at a glance, and to feel like
something a hospital admin or insurance officer would trust with real
paperwork. That context should drive every choice below, not a generic
"clean SaaS" default.

### 3.1 Typography

Two type families, each doing one job — no more than that:

| Role                              | Typeface        | Why |
|------------------------------------|------------------|-----|
| UI text (labels, buttons, body, headings) | **IBM Plex Sans** | A humanist grotesk built for dense, document-heavy interfaces (IBM designed it for exactly this kind of enterprise/dashboard use) — legible at small sizes, not a default-feeling choice like a bare system font stack |
| Numbers, dates, IDs, amounts        | **IBM Plex Mono** | Claims are fundamentally a ledger — amounts and dates should feel tabular and precise, the way they would on a real financial or medical form. Fixed-width digits also mean columns of numbers actually align. |

Both are free (Adobe/IBM open source), load easily from Google Fonts, and are
a deliberately *paired* family — not two unrelated fonts jammed together.

**Type scale** (defined once, referenced everywhere — never a one-off font
size in a component):

| Token             | Size | Weight | Used for                        |
|--------------------|------|--------|----------------------------------|
| `--text-page-title` | 22px | 700    | Page-level headings ("Patient Portal") |
| `--text-section`    | 13px | 600, uppercase, letter-spaced | Section labels ("Review", "My Claims") |
| `--text-body`       | 14px | 400    | Default body copy, form labels, table cells |
| `--text-data`       | 14px | 500, IBM Plex Mono | Claim amounts, dates, approved amounts |
| `--text-caption`    | 12px | 500    | Badge text, helper text, timestamps |

### 3.2 Color

A restrained, muted palette — deliberately **not** the generic bright-blue
SaaS default, and **not** a warm cream/terracotta look (that reads as an
AI-generated template at this point). Instead: a deep, desaturated slate-navy
as the single brand color, on a cool neutral (not stark white, not cream)
background — the kind of quiet, trustworthy palette you'd expect from an
actual insurance back-office tool.

| Token | Hex | Used for |
|-------|-----|----------|
| `--color-bg` | `#F5F6F8` | App background |
| `--color-surface` | `#FFFFFF` | Cards, modals, table backgrounds |
| `--color-border` | `#E2E5EA` | Dividers, input borders, table lines |
| `--color-text` | `#1A1D24` | Primary text |
| `--color-text-muted` | `#68707C` | Secondary text, labels, placeholders |
| `--color-primary` | `#2C4A6E` | Primary buttons, links, active states |
| `--color-primary-hover` | `#1F3752` | Primary button hover |

**Status colors** — each is a muted foreground on a pale tint background
(never a saturated "traffic light" red/green/yellow — this is a professional
tool, not a game):

| Status   | Foreground | Background |
|----------|------------|------------|
| Pending  | `#9A6324` | `#FCEFDD` |
| Approved | `#1E7A46` | `#E4F5EA` |
| Rejected | `#B3261E` | `#FBE7E6` |

**Rules for using this system:**
- Every color is a CSS custom property declared once in `globals.css` — a
  component file should never contain a raw hex code.
- The primary color is used sparingly: buttons and active/selected states
  only. It is not a decorative accent scattered through the UI.
- Status colors are the ONLY place color carries meaning beyond hierarchy —
  everywhere else, color is purely about text emphasis (primary vs. muted),
  not signaling.
- Border radius: a single consistent value (e.g. `10px` for cards/modals,
  `8px` for buttons/inputs) — defined once as a token, not eyeballed per
  component.

---

## 4. Professional Coding Standards

**Component responsibility**
- A component either fetches data and composes (a *page*) or renders what
  it's given (a *component*) — never both in the same file.
- Props are named for what they mean, not what they are — `status`, not
  `value`; `claim`, not `data`.

**State management — three kinds, three separate places**
- **Server state** (claims, user profile): TanStack Query, never copied into
  `useState`. If it comes from the API, it lives in a query cache, not local
  state.
- **Identity/auth state**: `AuthContext`, exactly one instance, read via a
  single `useAuth()` hook.
- **Local UI state** (form inputs, which tab is active, which modal is open):
  plain `useState`, scoped to the component that owns it — don't lift it
  higher than the components that actually need it.

**Data fetching**
- Every distinct filter/query combination gets its own query key
  (`["allClaims", filters]`) so TanStack Query caches them independently
  instead of overwriting one cache slot.
- Every mutation (submit claim, update claim) invalidates the query it
  affects on success — the UI should never require a manual page refresh to
  reflect a change it just made.

**Forms**
- Validate the obvious things client-side (required fields, positive
  numbers) for immediate feedback, but never assume client validation is
  sufficient — always surface the server's validation errors too, since
  that's the real source of truth.
- Disable the submit control while a mutation is in flight — no double-submits.

**Styling**
- No inline hex codes or font names in component files — everything comes
  from the tokens defined in `globals.css` (Section 3).
- No component-specific stylesheet files — one global stylesheet, organized
  by section, keeps the design system honest (if every component can invent
  its own styles, the token system stops being enforced).

**Accessibility (non-negotiable baseline, not a stretch goal)**
- Every form input has a real `<label>`, not just a placeholder.
- Every interactive element is reachable and operable by keyboard, with a
  visible focus state.
- Status badges carry the status as real text, not color alone.

**Naming**
- Components: PascalCase, named for what they render (`ClaimReviewModal`, not
  `Modal2`).
- Files: one component per file, filename matches the component name exactly.

---

## 5. Generation Prompts (one per file)

Build in this order — tokens and tooling first, so nothing references a
style or endpoint that doesn't exist yet.

### Step 1 — `package.json`
> Create a Vite + React package.json called "claims-platform-frontend".
> Dependencies: react, react-dom, react-router-dom, @tanstack/react-query,
> axios. Dev dependencies: vite, @vitejs/plugin-react. Scripts: dev, build,
> preview.

### Step 2 — `vite.config.js`
> Create a minimal Vite config using the React plugin, dev server on port 5173.

### Step 3 — `.env.example`
> Create a .env.example with VITE_API_URL, defaulting to
> http://localhost:5000/api.

### Step 4 — `index.html`
> Create a minimal Vite index.html: sets the page title to "Claims Management
> Platform", loads Google Fonts for IBM Plex Sans (weights 400/500/600/700)
> and IBM Plex Mono (weight 500), mounts a #root div, and loads
> /src/main.jsx as a module script.

### Step 5 — `src/globals.css`
> Create the single global stylesheet for the app — this is the only CSS file
> that should exist; no component gets its own stylesheet or inline style
> object.
>
> **Part A — tokens, declared once at the top under `:root`:**
> - Color variables for every value in Section 3.2: `--color-bg`,
>   `--color-surface`, `--color-border`, `--color-text`,
>   `--color-text-muted`, `--color-primary`, `--color-primary-hover`, and the
>   three status pairs as `--color-pending`, `--color-pending-bg`,
>   `--color-approved`, `--color-approved-bg`, `--color-rejected`,
>   `--color-rejected-bg`.
> - Type variables for every row in Section 3.1's scale: font sizes as
>   `--text-page-title`, `--text-section`, `--text-body`, `--text-data`,
>   `--text-caption`, plus `--font-ui` (IBM Plex Sans) and `--font-data` (IBM
>   Plex Mono).
> - Spacing/radius variables: `--radius-card` (10px), `--radius-control`
>   (8px), and a small spacing scale (`--space-xs/sm/md/lg`) so padding and
>   gaps are consistent instead of eyeballed per rule.
>
> **Part B — reusable classes, each named for what it IS, not what it looks
> like** (e.g. `.badge-approved`, never `.green-pill`):
> - Layout: `.app-shell`, `.navbar`, `.container`, `.card`
> - Typography helpers: `.page-title`, `.section-title`, `.data` (switches to
>   `--font-data`, used by wrapping any amount/date/id value)
> - Buttons: `.btn`, `.btn-primary`, `.btn-secondary`, each with a `:hover`
>   and `:disabled` state defined
> - Forms: `.form-group`, `.form-row` (side-by-side fields), styled `input`,
>   `textarea`, `select` — all sharing one border/radius/focus treatment
> - Table: `.table-wrapper`, base `table`/`th`/`td` styles, a `tr:hover` state
> - Status: `.badge` (base) + `.badge-pending`, `.badge-approved`,
>   `.badge-rejected` (each just swaps the two color variables — no
>   duplicated layout rules across the three)
> - Overlays: `.modal-backdrop`, `.modal-panel`, `.modal-header`
> - Navigation: `.tabs`, `.tabs button`, `.tabs button.active`
> - Feedback: `.error-text`, `.success-text`, `.empty-state`
>
> **Formatting rules for this file specifically:**
> - Group rules under a comment header per part (`/* === Tokens === */`,
>   `/* === Buttons === */`, etc.) in the same order as this prompt, so the
>   file reads top-to-bottom the same way this spec does.
> - One selector per rule block, properties in a consistent order (box model
>   → typography → color → misc), never a one-line minified rule.
> - Every color or font anywhere in this file is a `var(--token-name)` — if
>   you catch yourself typing a literal hex code or `"IBM Plex..."` a second
>   time outside `:root`, that's a sign it should have been a variable
>   reference instead.



### Step 6 — `src/api/client.js`
> Create a shared Axios instance reading its base URL from
> import.meta.env.VITE_API_URL. Add a request interceptor that reads a token
> from localStorage (key: claims_token) and attaches it as an Authorization
> Bearer header on every outgoing request if present. Also export a
> FILE_BASE_URL derived from the API URL (stripping the /api suffix), for
> building links to uploaded documents.

### Step 7 — `src/api/claims.js`
> Using the shared Axios client, export one named async function per backend
> endpoint: loginRequest(email, password), fetchMyClaims(), fetchAllClaims
> (filters object — status, dateFrom, dateTo, minAmount, maxAmount, page,
> limit — building only the params that were actually provided),
> fetchClaimById(id), submitClaim(formData) (multipart), updateClaim(id,
> payload). Each function returns just the relevant data from the response,
> not the whole Axios response object.

### Step 8 — `src/context/AuthContext.jsx`
> Create a React context + provider holding: the current user (or null), a
> loading flag (true until localStorage has been checked once on mount), a
> login(email, password) function that calls loginRequest, stores the
> returned token + user in localStorage, and updates state, and a logout()
> function that clears localStorage and resets state. Export a useAuth()
> hook that throws a clear error if used outside the provider.

### Step 9 — `src/components/ProtectedRoute.jsx`
> Create a route guard component taking an optional `role` prop and children.
> While auth is loading, render nothing. If there's no logged-in user,
> redirect to /login. If a role was specified and doesn't match the current
> user's role, redirect to /login. Otherwise render the children.

### Step 10 — `src/components/StatusBadge.jsx`
> Create a small component taking a `status` prop ("Pending" / "Approved" /
> "Rejected") and rendering it as text inside a span, with a CSS class built
> from the status value so it picks up the right color pair from
> globals.css. No color logic in this file — it only assembles a class name.

### Step 11 — `src/components/Navbar.jsx`
> Create a navbar showing the app name, and if a user is logged in, their
> name, their role, and a log-out button that calls logout() and redirects
> to /login.

### Step 12 — `src/components/ClaimReviewModal.jsx`
> Create a modal component taking a `claim` object and an `onClose` callback.
> Shows the claim's full details (name, email, amount, submission date,
> current status, document link if present, description). Includes a form
> for status (select), approved amount (number input), and insurer comments
> (textarea), pre-filled with the claim's current values. On save, calls the
> update-claim mutation; require a valid positive approved amount if status
> is being set to Approved. On success, invalidate the claims list query and
> close the modal. Show the server's error message inline on failure without
> closing the modal.

### Step 13 — `src/pages/Login.jsx`
> Create the login page: a role tab toggle (Patient / Insurer, UI-only —
> see Section 1.2), an email + password form, inline error display, and a
> "demo accounts" section with the two seeded credential pairs as quick-fill
> links. On submit, call the auth context's login(), and redirect based on
> the ROLE THE SERVER RETURNED, showing a message if it doesn't match the
> tab the user picked instead of silently redirecting to the wrong dashboard.

### Step 14 — `src/pages/PatientDashboard.jsx`
> Create the patient dashboard with two tabs, using the `.tabs` class from
> globals.css: **"Submit a Claim"** and **"My Claims."**
>
> **"Submit a Claim" tab — the claim form, field by field:**
> 1. `Name` — text input, required, pre-filled from the logged-in user
> 2. `Email` — email input, required, pre-filled from the logged-in user
>    (Name + Email sit side by side using `.form-row`)
> 3. `Claim Amount` — number input, required, min value just above 0, step
>    0.01, labeled with the currency so the units are unambiguous
> 4. `Description` — textarea, required, placeholder text hints at what to
>    write ("Briefly describe the treatment or expense…")
> 5. `Supporting Document` — file input, optional, `accept` restricted to
>    pdf/jpg/jpeg/png/webp, with a caption noting the 5MB limit so the
>    constraint is visible before the user hits the server-side error
> 6. Submit button, using `.btn-primary`, label "Submit Claim" — label never
>    changes across states other than a pending variant ("Submitting…")
>    while the mutation is in flight, per the active-voice / consistent-
>    vocabulary rule in the coding standards
> 7. Inline validation message (`.error-text`) above the button for
>    client-side catches (missing field, non-positive amount); inline
>    success message (`.success-text`) after a successful submit
> 8. On success: every field resets except Name/Email (those stay
>    pre-filled, since the same patient will likely file another claim)
>
> **"My Claims" tab — the table:**
> - Columns, in this order: Submitted (date), Amount (wrapped in `.data`),
>   Status (`StatusBadge`), Approved Amount (`.data`, em-dash if null),
>   Comments (em-dash if empty), Document (a "View" link if present,
>   em-dash if not)
> - Loading / empty / error states exactly as specified in Section 1.9 —
>   the empty message should read "You haven't submitted any claims yet,"
>   not a generic "No data"

### Step 15 — `src/pages/InsurerDashboard.jsx`
> Create the insurer dashboard.
>
> **Filter bar, field by field** (staged in local state, only sent to the
> server when "Apply Filters" is clicked, per Section 1.6):
> 1. `Status` — select: All / Pending / Approved / Rejected
> 2. `Date From` — date input
> 3. `Date To` — date input
> 4. `Min Amount` — number input
> 5. `Max Amount` — number input
> 6. `Apply Filters` button (`.btn-primary`) and `Reset` button
>    (`.btn-secondary`) sitting at the end of the same row
>
> **Summary row** above the table: a plain-text count of pending / approved /
> rejected claims in the current result set — gives the insurer an at-a-glance
> read before they scan the table.
>
> **Claims table, column by column:**
> - Patient — name on the first line, email in muted text underneath
> - Submitted — date, wrapped in `.data`
> - Amount — wrapped in `.data`
> - Status — `StatusBadge`
> - Approved Amount — wrapped in `.data`, em-dash if not yet decided
>
> Clicking any row opens `ClaimReviewModal` with that row's already-fetched
> data (no extra request). On modal close, refetch the list so a just-made
> decision is reflected immediately, per Section 1.7.

### Step 16 — `src/App.jsx`
> Define routes only: /login (redirects to the right dashboard if already
> logged in), /patient (wrapped in ProtectedRoute role="patient"), /insurer
> (wrapped in ProtectedRoute role="insurer"), and a catch-all redirect to
> /login. No data fetching or business logic in this file.

### Step 17 — `src/main.jsx`
> Create the entry point: instantiate a QueryClient, and render the app
> wrapped in QueryClientProvider → BrowserRouter → AuthProvider → App, in
> that order. Import globals.css here — this is the only file in the app
> that imports it, since it's a global stylesheet, not a per-component one.

---

## 6. Suggested Build Order (recap)

1. Tooling (package.json, vite.config.js, .env.example, index.html)
2. Design tokens (globals.css) — before any component, since everything else
   references it
3. API layer (client.js, claims.js)
4. Auth (AuthContext.jsx)
5. Shared components (ProtectedRoute, StatusBadge, Navbar, ClaimReviewModal)
6. Pages (Login, PatientDashboard, InsurerDashboard)
7. Wiring (App.jsx, main.jsx)

Once both blueprints are built out and the frontend is actually talking to
the backend end-to-end, you've got a complete, presentable submission — that's
the point where you'd move on to the README, the demo recording, and (if you
have runway left) an even deeper pass on the automated tests.