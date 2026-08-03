# Claims Management Platform — Backend Blueprint

This is a planning document, not code. It gives you:

1. **The flow** — how a request actually moves through the system, including
   error paths
2. **The folder structure** — where every piece of logic lives and why
3. **Professional coding standards** — the conventions your code should follow
   regardless of who (or what) writes it
4. **Generation prompts** — one prompt per file, written so you can feed each
   one to an AI coding tool (or use it as a spec while hand-coding)
5. **A proper test suite** — endpoint-level tests, not an afterthought

Build in the order listed. Phase 1 is the working core. Phase 2 hardens it —
validation, error handling, security, logging, pagination, and tests. Do not
skip Phase 2: "Code Quality" and "Effort" are explicit evaluation criteria in
this assignment, and Phase 2 is where those get judged.

---

## 1. System Flow

### 1.1 Request lifecycle (every API call)

```
Client (React)
  → HTTP request, JWT in Authorization header (except /login)
  → Express app
      → helmet (security headers)
      → CORS check
      → morgan (request logging)
      → JSON body parser
      → Route matched (authRoutes / claimRoutes)
      → Rate limiter (login route only)
      → Auth middleware: verifies JWT, attaches req.user = {id, role, name, email}
      → Role middleware: rejects if req.user.role isn't allowed for this route
      → Validation middleware: rejects malformed input before it reaches business logic
      → (claims only) Multer middleware: parses multipart body + saved file
      → Controller: talks to the Model, builds the response
      → Model (Mongoose): reads/writes MongoDB
      → Response sent back as JSON
      → (on any thrown error, anywhere in this chain) → centralized error handler → clean JSON error
```

Every protected route passes through **auth → role → validation → (upload) →
controller**, in that order. Validate *before* touching the database — never
let unchecked input reach a Mongoose query or a file write.

### 1.2 Login flow

```
1. Client POSTs { email, password } to /api/auth/login
2. Rate limiter checks this IP hasn't exceeded attempts (e.g. 10 / 15 min)
3. Validation middleware confirms both fields are present and email is well-formed
4. Controller looks up the user by email
5. bcrypt.compare(plaintext password, stored hash)
6. If it matches: sign a JWT containing { id, role, name, email }
7. Return { token, user } to the client
8. On any mismatch (unknown email OR wrong password): respond 401 with the
   SAME generic message either way — never reveal which one was wrong
```

### 1.3 Patient submits a claim

```
1. Patient fills the form + optionally attaches a file
2. Client sends multipart/form-data to POST /api/claims, with the JWT attached
3. Auth middleware confirms identity; role middleware confirms role === "patient"
4. Multer saves the uploaded file to disk (type/size checked here), exposes it as req.file
5. Validation middleware checks name/email/claimAmount/description are present,
   well-typed, and claimAmount > 0 — request is rejected before the controller runs
   if anything fails
6. Controller creates a Claim document: status defaults to "Pending",
   patient field = req.user.id (never trust a patient-supplied ID)
7. Respond 201 with the created claim
```

### 1.4 Insurer reviews a claim

```
1. Insurer opens the dashboard → GET /api/claims?page=&limit=&status=&dateFrom=&dateTo=&minAmount=&maxAmount=
2. Controller builds a MongoDB query object from whichever filters were sent,
   coercing types explicitly (never pass raw req.query straight into a query —
   see Security section) and applies pagination
3. Insurer clicks one claim → GET /api/claims/:id → controller checks the id is
   a valid ObjectId, then checks the caller is either the claim's owner or an
   insurer, otherwise 403
4. Insurer sets status / approved amount / comments → PATCH /api/claims/:id
5. Validation middleware confirms status (if present) is one of the three valid
   values and approvedAmount (if present) is a non-negative number
6. Controller applies only the fields that were sent; if status is being set to
   anything other than "Pending", stamps reviewedBy + reviewedAt
7. Respond with the updated claim
```

### 1.5 Error flow (the part most people skip)

```
Any middleware or controller throws or calls next(err)
  → centralized error-handling middleware (last thing registered in app.js)
      → if it's a known error type (validation, cast error, multer error):
          respond with the right status code + a clean message
      → otherwise: log the full error server-side, respond 500 with a generic
        "something went wrong" message (never leak stack traces to the client)
```

### 1.6 Where each rule is enforced

| Rule                                             | Enforced in                     |
|---------------------------------------------------|----------------------------------|
| Must be logged in                                | `requireAuth` middleware         |
| Must have the right role for this route           | `requireRole` middleware         |
| Input is well-formed                              | validator middleware (per-route) |
| File type/size limits                              | upload middleware                |
| Repeated failed logins get throttled               | rate-limit middleware (login route) |
| Only the claim's owner or an insurer can view it   | controller (checked against `req.user`, never trusted input) |
| Only insurers can change status/amount/comments    | `requireRole` + route wiring     |
| No stack traces or raw DB errors reach the client  | centralized error handler        |

---

## 2. Folder Structure

No `src/` wrapper — every module folder sits directly at the project root,
next to `package.json`. Flatter, one less level to navigate, and matches how
most small-to-mid Express APIs are actually laid out in practice.

```
backend/
├── .env                        # local secrets — never committed
├── .env.example                # documents required variables
├── .gitignore
├── package.json
├── jest.config.js               # test runner config
├── app.js                       # builds and exports the Express app (no .listen() here)
├── index.js                     # imports app.js, connects the DB, starts listening
│
├── config/
│   └── db.js                    # MongoDB connection logic
│
├── constants.js                 # shared enums/constants (claim statuses, roles, mimetypes)
│
├── models/
│   ├── User.js
│   └── Claim.js
│
├── middleware/
│   ├── auth.js                  # requireAuth, requireRole
│   ├── upload.js                # multer config
│   ├── validate.js              # runs a given schema against req, forwards errors
│   ├── errorHandler.js          # centralized error + 404 handler
│   └── rateLimiter.js           # login-route limiter
│
├── validators/
│   ├── authValidators.js        # login schema
│   └── claimValidators.js       # createClaim / updateClaim schemas
│
├── controllers/
│   ├── authController.js
│   └── claimController.js
│
├── routes/
│   ├── authRoutes.js
│   └── claimRoutes.js
│
├── utils/
│   ├── asyncHandler.js          # wraps async controllers so thrown errors reach errorHandler
│   └── ApiError.js              # a small custom error class carrying a status code + message
│
├── scripts/
│   └── seed.js
│
├── uploads/                     # gitignored — uploaded files land here
│
└── tests/
    ├── setup.js                  # connects to a test database before the suite, disconnects after
    ├── auth.test.js               # login success/failure, rate limiting
    ├── claims.patient.test.js     # submit + view own claims, role boundaries
    └── claims.insurer.test.js     # filters, review/update, access control
```

**What changed from a bare-minimum structure, and why:**
- **No `src/` layer** — everything that isn't config/tooling lives in its own
  top-level, purpose-named folder. Nothing is buried an extra directory deep
  for no reason; `models/User.js` is one hop from the project root, not two.
- **`app.js` vs `index.js` split** — this is the single most valuable
  structural change for testability, independent of the `src/` question.
  `app.js` builds and exports the Express `app` object with all
  middleware/routes attached, but never calls `.listen()`. `index.js` imports
  that app, connects to the DB, and starts listening. Your test suite imports
  `app.js` directly and drives it with Supertest, with no real network port
  involved.
- **`validators/`** — validation rules are data (schemas), not behavior.
  Keeping them separate from `middleware/validate.js` (the thing that *runs* a
  schema) means you can unit-test a validator without spinning up Express at all.
- **`utils/asyncHandler.js`** — every async controller doing `try { ... } catch
  (err) { next(err) }` by hand is repetitive and easy to forget in one route.
  A single wrapper function around each controller removes that repetition and
  guarantees no route ever silently swallows an error.
- **`utils/ApiError.js`** — a small class (`message`, `statusCode`) so
  controllers can `throw new ApiError(404, "Claim not found")` instead of
  manually calling `res.status().json()` inline everywhere. The error handler
  knows how to read it; anything else falls back to a generic 500.
- **`tests/` at the repo root** (still, even without `src/`) — keeps test code
  visibly separate from application code, which is the convention most
  reviewers expect.

---

## 3. Professional Coding Standards

Apply these across every file, not just the ones explicitly called out above.

**Naming**
- Files: camelCase for logic files (`claimController.js`), PascalCase only for
  Mongoose models (`Claim.js`, `User.js`) since they export a class-like object.
- Functions: verbs (`createClaim`, `getMyClaims`), never nouns.
- Constants that don't change (allowed mimetypes, status enum values): declare
  once, import everywhere — never repeat the literal string `"Approved"` in
  five different files. Put shared constants in the root-level `constants.js`.

**Function shape**
- One responsibility per function. If a controller function is validating,
  querying, *and* transforming the response shape, that's three functions
  pretending to be one.
- Controllers stay thin: read input → call into validation/model → shape
  response. No business rules buried in a route file, no database queries
  inside a middleware.
- Every exported function gets a one-line comment above it stating what it
  does and any non-obvious constraint (e.g. "never trust req.body.patient —
  always derive from req.user.id").

**Error handling**
- Never swallow an error silently (empty catch block). Either handle it
  meaningfully or let it propagate to the error handler.
- Distinguish operational errors (bad input, not found, unauthorized — expected,
  safe to describe to the client) from programming errors (bugs — log fully,
  tell the client nothing specific).

**Consistency**
- Every API response follows the same envelope shape, e.g.
  `{ data: ... }` on success, `{ error: { message, code } }` on failure —
  pick one and use it everywhere, don't mix ad-hoc shapes route to route.
- Every list endpoint that could grow unbounded (`GET /claims`) is paginated
  from day one, not bolted on later.

**Comments**
- Comment *why*, not *what*. `// never trust client-supplied patient id` is
  useful. `// find claim by id` above `Claim.findById(id)` is noise — delete it.

**Environment & secrets**
- Nothing that varies by environment (DB URL, JWT secret, port) is ever
  hardcoded — it comes from `process.env`, with `.env.example` documenting
  every variable a new developer needs to set.

---

## 4. Generation Prompts (one per file)

Build in this order.

### Phase 1 — Core

**Step 1 — `package.json`**
> Create a Node.js backend package.json for an Express + MongoDB REST API
> called "claims-platform-backend". Dependencies: express, mongoose, bcryptjs,
> jsonwebtoken, multer, cors, dotenv, helmet, morgan, express-rate-limit, and a
> validation library (express-validator). Dev dependencies: nodemon, jest,
> supertest, mongodb-memory-server. Scripts: `start` (node index.js), `dev`
> (nodemon index.js), `seed` (node scripts/seed.js), `test` (jest
> --runInBand).

**Step 2 — `.env.example`**
> Create a .env.example with placeholders for: PORT (default 5000), MONGO_URI,
> JWT_SECRET, JWT_EXPIRES_IN (e.g. 7d), CLIENT_URL.

**Step 3 — `config/db.js`**
> Write a function that connects to MongoDB using mongoose, reading the
> connection string from process.env.MONGO_URI. Log success or failure
> clearly. On failure, exit the process. Export the function.

**Step 4 — `constants.js`**
> Define and export shared constants: CLAIM_STATUSES (array: "Pending",
> "Approved", "Rejected"), USER_ROLES ("patient", "insurer"), and
> ALLOWED_UPLOAD_MIMETYPES (application/pdf, image/jpeg, image/png,
> image/webp). Every other file that needs these values imports them from here
> instead of repeating string literals.

**Step 5 — `models/User.js`**
> Define a Mongoose schema for a User with: name (string, required), email
> (string, required, unique, lowercase, trimmed), password (string, required —
> stores a bcrypt hash), role (string, enum from USER_ROLES constant,
> required). Add timestamps. Export the model.

**Step 6 — `models/Claim.js`**
> Define a Mongoose schema for a Claim with: patient (ObjectId ref User,
> required, indexed), name, email, claimAmount (number, min 0, required,
> indexed), description (required), documentPath, documentOriginalName,
> status (enum from CLAIM_STATUSES, default "Pending", indexed),
> approvedAmount (default null), insurerComments (default ""), reviewedBy
> (ObjectId ref User, default null), reviewedAt (default null), submissionDate
> (default now, indexed). Add timestamps. Export the model.

**Step 7 — `utils/ApiError.js`**
> Write a small class extending Error, taking (statusCode, message) in its
> constructor and storing both as properties, plus a boolean `isOperational =
> true` to mark it as an expected/handled error type. Export it.

**Step 8 — `utils/asyncHandler.js`**
> Write a higher-order function that takes an async Express handler function
> and returns a new function with the same (req, res, next) signature, which
> calls the original inside a try/catch (or `.catch()` on the returned
> promise) and forwards any error to `next(err)`. Export it. Every controller
> function gets wrapped in this before being passed to a route.

**Step 9 — `middleware/auth.js`**
> Write two Express middleware functions.
> `requireAuth`: reads the Authorization header, expects "Bearer <token>",
> verifies it with jsonwebtoken using process.env.JWT_SECRET, attaches the
> decoded payload to req.user on success. Missing/invalid token → throw an
> ApiError(401, "...") rather than responding directly, so the centralized
> error handler formats it consistently.
> `requireRole(...allowedRoles)`: returns middleware that throws
> ApiError(403, "...") if req.user.role isn't in the allowed list.
> Export both.

**Step 10 — `middleware/upload.js`**
> Configure multer with disk storage into a local `uploads` folder (create if
> missing), unique filenames (timestamp + random number, original extension
> preserved). Restrict accepted mimetypes to the ALLOWED_UPLOAD_MIMETYPES
> constant, rejecting anything else with a clear multer error. Cap file size at
> 5MB. Export the configured instance.

**Step 11 — `middleware/errorHandler.js`**
> Write two Express error-handling exports.
> `notFoundHandler`: a middleware placed after all routes that throws
> ApiError(404, "Route not found") for any unmatched request.
> `errorHandler`: a 4-arg Express error middleware (err, req, res, next) placed
> last in the app. If `err` is an ApiError (or has `isOperational: true`),
> respond with its statusCode and message in a consistent envelope, e.g.
> `{ error: { message } }`. Otherwise, log the full error server-side with
> console.error and respond 500 with a generic message — never leak the raw
> error or stack trace to the client. Handle Mongoose CastError (bad ObjectId)
> and multer errors as 400s specifically rather than falling through to 500.

**Step 12 — `middleware/rateLimiter.js`**
> Using express-rate-limit, configure and export a limiter for the login route:
> a window of 15 minutes, max 10 requests per IP, with a clear JSON error
> message on limit exceeded.

**Step 13 — `validators/authValidators.js`**
> Using express-validator, define a validation chain for the login route:
> email is required and must be a valid email format, password is required and
> non-empty. Export it in a form that can be spread directly into the route's
> middleware array, alongside a shared "check results and throw ApiError(400,
> ...) if invalid" step.

**Step 14 — `validators/claimValidators.js`**
> Using express-validator, define two validation chains:
> `createClaimValidator`: name (required, string), email (required, valid
> email), claimAmount (required, numeric, > 0), description (required,
> non-empty string).
> `updateClaimValidator`: status (optional, must be one of CLAIM_STATUSES),
> approvedAmount (optional, numeric, >= 0), insurerComments (optional, string).
> Both should reuse the same "check results and throw ApiError(400, ...)"
> pattern as the auth validator.

**Step 15 — `middleware/validate.js`**
> Write a small reusable middleware factory: given the result of
> express-validator's validationResult(req), if there are errors, throw
> ApiError(400, ...) with the collected messages; otherwise call next(). This
> is the shared "check results" step referenced in Steps 13–14 — define it
> once here and import it into both validator files.

**Step 16 — `controllers/authController.js`**
> Write `login` and `me`, each wrapped for use with asyncHandler.
> `login`: finds the user by email, compares password with bcrypt, on mismatch
> throws ApiError(401, "Invalid credentials") — same message whether the email
> or password was wrong. On success, signs a JWT (payload: id, role, name,
> email) and returns { token, user }.
> `me`: reads req.user.id, returns the full user record minus the password
> field via asyncHandler; throws ApiError(404, ...) if somehow not found.

**Step 17 — `controllers/claimController.js`**
> Write five handlers, each wrapped for use with asyncHandler:
> - `createClaim`: derives `patient` from req.user.id (never from the body).
>   Builds the claim from validated body fields + optional req.file. Returns
>   201 with the created claim.
> - `getMyClaims`: returns claims where patient === req.user.id, paginated
>   (accept page/limit query params, default page=1, limit=10), newest first,
>   including a total count for the client to compute page count.
> - `getAllClaims`: insurer-only. Builds a MongoDB filter from status,
>   dateFrom, dateTo, minAmount, maxAmount — explicitly coercing each to the
>   right type (Number()/new Date()) rather than passing req.query values in
>   raw. Paginated the same way as getMyClaims.
> - `getClaimById`: validates the id looks like a valid Mongo ObjectId before
>   querying (throw ApiError(400, "Invalid claim id") if not). Throws
>   ApiError(404, ...) if not found. Throws ApiError(403, ...) unless the
>   caller is the claim's own patient or an insurer.
> - `updateClaim`: insurer-only. Applies only the fields present in the
>   (already-validated) body. If status is set to anything other than
>   "Pending", stamps reviewedBy = req.user.id, reviewedAt = new Date().

**Step 18 — `routes/authRoutes.js`**
> Wire an Express router: POST /login → loginLimiter, authValidators, then
> authController.login. GET /me → requireAuth, then authController.me.

**Step 19 — `routes/claimRoutes.js`**
> Wire an Express router:
> - POST / → requireAuth, requireRole("patient"), upload.single("document"),
>   createClaimValidator, claimController.createClaim
> - GET /mine → requireAuth, requireRole("patient"), claimController.getMyClaims
> - GET / → requireAuth, requireRole("insurer"), claimController.getAllClaims
> - GET /:id → requireAuth, claimController.getClaimById
> - PATCH /:id → requireAuth, requireRole("insurer"), updateClaimValidator,
>   claimController.updateClaim

**Step 20 — `app.js`**
> Build the Express app (do NOT call .listen() here — that belongs in
> index.js, so tests can import this file directly). Load dotenv. Apply
> helmet, CORS restricted to process.env.CLIENT_URL, morgan logging, JSON body
> parsing, and static serving of the uploads folder at /uploads. Add GET
> /api/health. Mount authRoutes at /api/auth and claimRoutes at /api/claims.
> Register notFoundHandler and errorHandler last, in that order. Export the
> app.

**Step 21 — `index.js`**
> Import the app from app.js and the connectDB function from config/db.js.
> Connect to the database, and once connected, call app.listen on
> process.env.PORT, logging the port on success.

**Step 22 — `scripts/seed.js`**
> Write a one-off script that connects to the database, then creates (if not
> already present) two patient users and one insurer user with hardcoded demo
> emails/passwords, hashing each password with bcrypt before saving. Log what
> was created, then disconnect and exit cleanly.

---

## 5. API Test Suite (Phase 2 — do not skip)

Use **Jest** as the runner and **Supertest** to drive the Express app directly
(via the `app.js` export — no real server needs to be running). Use
**mongodb-memory-server** so tests run against a real, disposable in-memory
MongoDB instance rather than mocking Mongoose — this catches real schema and
query bugs that mocks would hide.

### 5.1 `tests/setup.js`
> Write a Jest setup file that, before all tests, starts an in-memory MongoDB
> instance (mongodb-memory-server) and connects mongoose to it. After all
> tests, disconnects mongoose and stops the memory server. Export a helper to
> clear all collections between individual tests (afterEach), so tests don't
> leak state into each other.

### 5.2 `tests/auth.test.js`
> Using Supertest against the exported app, write tests covering:
> - Seeding one patient and one insurer user directly via the User model
>   (bcrypt-hashing the password) before each test.
> - POST /api/auth/login with correct patient credentials → 200, response
>   contains a token and a user object with role "patient".
> - POST /api/auth/login with correct insurer credentials → 200, role
>   "insurer".
> - POST /api/auth/login with a wrong password → 401, generic error message.
> - POST /api/auth/login with a non-existent email → 401, the SAME generic
>   error message as the wrong-password case (asserting the messages are
>   identical, not just both 401 — this is the point of the test).
> - POST /api/auth/login with a missing password field → 400 (validation
>   catches it before it reaches the controller).
> - GET /api/auth/me with a valid token → 200, correct user data, password
>   field absent from the response.
> - GET /api/auth/me with no Authorization header → 401.
> - GET /api/auth/me with a malformed/expired token → 401.

### 5.3 `tests/claims.patient.test.js`
> Using Supertest, with a seeded patient user and a logged-in token:
> - POST /api/claims with valid fields and no file → 201, claim persisted with
>   status "Pending" and patient set to the logged-in user's id (assert this
>   directly against the database, not just the response body).
> - POST /api/claims with a missing required field (e.g. no description) →
>   400, and assert nothing was written to the database.
> - POST /api/claims with claimAmount = 0 or negative → 400.
> - POST /api/claims with an attached file → 201, and the response's
>   documentPath corresponds to a file that actually exists on disk.
> - POST /api/claims with an unsupported file type (e.g. a .txt file) → 400
>   from the upload middleware.
> - GET /api/claims/mine → 200, returns only claims created by this patient,
>   not claims from a second seeded patient created in the same test.
> - POST /api/claims as an insurer token → 403 (role boundary is enforced,
>   not just hidden in the UI).
> - GET /api/claims (the insurer-only list route) as a patient token → 403.
> - PATCH /api/claims/:id as a patient token (even on their own claim) → 403.

### 5.4 `tests/claims.insurer.test.js`
> Using Supertest, with a seeded insurer user, a seeded patient user, and a few
> claims created directly via the Claim model with varying status/amount/dates:
> - GET /api/claims with no filters → 200, returns all seeded claims.
> - GET /api/claims?status=Approved → 200, returns only claims with that
>   status.
> - GET /api/claims?minAmount=&maxAmount= → 200, returns only claims within
>   that numeric range (test both boundary-inclusive values).
> - GET /api/claims?dateFrom=&dateTo= → 200, returns only claims submitted in
>   that window.
> - GET /api/claims?page=2&limit=1 with 3 seeded claims → 200, returns exactly
>   one claim, and it's the correct one for that page given the sort order.
> - GET /api/claims/:id for a claim belonging to a different patient, called
>   with the insurer token → 200 (insurers can view any claim).
> - GET /api/claims/:id for a claim belonging to a different patient, called
>   with a patient token that is NOT the owner → 403.
> - GET /api/claims/:id with a malformed id (not a valid ObjectId) → 400, not
>   a 500.
> - GET /api/claims/:id with a well-formed but nonexistent id → 404.
> - PATCH /api/claims/:id setting status to "Approved" with a valid
>   approvedAmount → 200, and assert in the database that reviewedBy and
>   reviewedAt were both set.
> - PATCH /api/claims/:id setting status to "Approved" with NO approvedAmount
>   → still succeeds at the API layer if your business rule allows it, OR 400
>   if you've chosen to require an amount for approval — pick one behavior
>   explicitly and assert it (don't leave this ambiguous, since the controller
>   spec above doesn't mandate either way — decide when you write this test).
> - PATCH /api/claims/:id setting status to "Rejected" → 200, and assert
>   approvedAmount stays null unless explicitly provided.
> - PATCH /api/claims/:id with an invalid status value (e.g. "Approvedd") →
>   400.

### 5.5 What "good" looks like here
- Every test asserts against the database state, not just the HTTP response —
  a 200 with the wrong data persisted is still a bug.
- Every role-boundary test exists in both directions: prove the allowed role
  succeeds AND prove the disallowed role is rejected. One without the other is
  half a test.
- Tests don't depend on execution order — `afterEach` clears collections so
  each test starts from a known, empty state.
- Run with `npm test` before every commit. If you only add this at the end,
  you've only proven the final state works — for this assignment that's
  enough, but if you have time, write tests for each controller as you build
  it (test-first is a fine habit, not a requirement here).

---

## 6. Suggested Build Order (recap)

1. package.json → .env.example → config/db.js → constants.js
2. Models (User, Claim)
3. Utils (ApiError, asyncHandler)
4. Middleware (auth, upload, errorHandler, rateLimiter)
5. Validators + validate.js
6. Controllers (auth, claim)
7. Routes (auth, claim)
8. app.js → index.js
9. scripts/seed.js — run once the above is working, to populate demo users
10. Tests — write these against the finished Phase 1 + Phase 2 backend, run
    `npm test`, and only move on once everything is green

Once this is running, seeded, and fully tested, say the word and I'll put
together the matching frontend blueprint in the same format.