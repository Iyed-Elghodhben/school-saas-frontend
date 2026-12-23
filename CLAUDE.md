# CLAUDE.md

This file provides guidance to Claude Code when working with code in this repository.

## Commands

### Development
```bash
npm run dev          # Start development server at http://localhost:5173
npm run build        # Type-check + build for production (dist/)
npm run preview      # Preview production build locally
```

### Type Checking
```bash
npx vue-tsc --noEmit   # TypeScript type check only (no emit)
```

## Project Context

School management SaaS for the Tunisian private school market.
**Backend**: Laravel 12 API at `http://localhost/school-saas/public/v1`
**Auth**: JWT (tymon/jwt-auth) — token stored in `localStorage` under key `jwt_token`

## Architecture Overview

Vue 3 + TypeScript SPA. Separate project from the Laravel backend.
Multi-language (FR/AR) with RTL support for Arabic.

### Core Stack
- **Framework**: Vue 3.5 with Composition API + TypeScript
- **Build**: Vite 5
- **State**: Pinia 3
- **Routing**: Vue Router 4 with HTML5 history mode
- **UI**: shadcn-vue pattern (Tailwind CSS v3 + Radix Vue + CVA)
- **HTTP**: Axios + ApiService (static class) + JwtService + axios-retry
- **i18n**: Vue I18n 9 (FR/AR) with RTL support
- **Icons**: Lucide Vue Next

### Primary Color
Emerald `#059669` — defined as CSS variable `--primary: 161 91% 30%` in `src/assets/main.css`.
**Never hardcode color hex values** — always use Tailwind's `bg-primary`, `text-primary`, etc.

### Directory Structure
```
src/
├── core/
│   ├── plugins/
│   │   └── i18n.ts           # createI18n — single plugin entry point
│   └── services/
│       ├── ApiService.ts     # Static HTTP service — deduplication, retry, JWT refresh, AbortController
│       └── JwtService.ts     # Token storage — getToken / saveToken / destroyToken (localStorage)
├── translations/
│   ├── fr.json               # French translations (primary) — Module.lang.key format
│   └── ar.json               # Arabic translations
├── assets/
│   └── main.css              # Tailwind directives + CSS variables (design tokens) + badge utilities
├── components/
│   └── ui/                   # shadcn-style primitives (Button, Input, Card...)
├── layouts/
│   └── DirectorLayout.vue    # Sidebar + topbar shell for authenticated pages
├── lib/
│   └── utils.ts              # cn() (clsx + tailwind-merge), formatTND(), formatDate()
├── pages/
│   ├── LoginPage.vue         # Public — JWT login form
│   ├── DashboardPage.vue     # KPI cards + overdue summary
│   ├── StudentsPage.vue      # Student list + add modal
│   └── PaymentsPage.vue      # Payment list + record payment modal
├── router/
│   └── index.ts              # Routes + beforeEach guard (auth + guest redirect)
└── stores/
    ├── auth.ts               # Pinia auth store — login, logout, fetchMe, init
    └── config.ts             # Pinia config store — setLang() (locale + dir + localStorage)
```

### Key Architectural Patterns

#### API Service Layer
All HTTP calls go through `ApiService` — **never use `fetch` or raw `axios` directly**.

```typescript
import ApiService from '@/core/services/ApiService'

// GET with deduplication (same URL/params = shared promise)
const { data } = await ApiService.get('/students', { search: 'Ahmed' })

// POST / PUT / PATCH / DELETE
const { data } = await ApiService.post('/payments', payload)
const { data } = await ApiService.patch(`/payments/${id}/record`, payload)
await ApiService.delete(`/students/${id}`)
```

`ApiService` is initialized once in `main.ts` via `ApiService.init()`.
`ApiService.cancelRequests()` is called in `router.beforeEach()` to abort in-flight GETs on navigation.

#### JWT Service
`JwtService` is the **only** place that reads/writes the token:

```typescript
import JwtService from '@/core/services/JwtService'

JwtService.getToken()        // → string | null
JwtService.saveToken(token)  // persists to localStorage
JwtService.destroyToken()    // removes from localStorage
```

After login or logout, always call `ApiService.setHeader()` to sync the Authorization header.

#### JWT Refresh Flow
1. `ApiService` intercepts a **401** response
2. If not already refreshing: calls `POST /auth/refresh` with the current (expired) token
3. New token is saved via `JwtService.saveToken()` and header is updated
4. The original failed request is **retried automatically** with the new token
5. Any other requests that arrived during the refresh are **queued** and resolved once the new token is ready
6. If refresh itself fails: token is destroyed and user is redirected to `/login`

#### Authentication Flow
1. `LoginPage.vue` calls `auth.login(email, password)`
2. `auth.ts` POSTs to `/auth/login` via `ApiService.post()`
3. Token saved via `JwtService.saveToken()`, header updated via `ApiService.setHeader()`
4. Router guard in `router/index.ts` calls `auth.init()` on every navigation to restore session
5. On unrecoverable 401: `ApiService` redirects to `/login` and destroys token

#### Retry Policy (axios-retry)
- **3 retries** with **exponential backoff**: 1s → 2s → 4s
- Retries on: network errors, idempotent request errors, 5xx responses
- **Never** retries on 401 or 403 (handled by refresh logic above)

#### GET Deduplication
Concurrent calls to the same endpoint + params share one promise.
The in-flight promise is stored in `ApiService.ongoingRequests` (a `Map<string, Promise>`).
This prevents duplicate API calls from multiple components mounting simultaneously.

#### Request Cancellation
`ApiService.cancelRequests()` aborts all GET requests on route change via `AbortController`.
Cancelled requests resolve silently with `{ status: { code: 499 } }` instead of throwing.

#### Multi-Tenancy
The backend resolves the school from the JWT token via `SchoolTenantMiddleware`.
The frontend never sends `school_id` — it is extracted server-side.

#### Routing
- `/login` — guest only (redirects to `/dashboard` if already authenticated)
- `/dashboard`, `/students`, `/payments` — auth required (redirects to `/login` if not)
- All authenticated routes are children of `DirectorLayout`

#### i18n & RTL
Translation files: `src/translations/fr.json` and `ar.json` (JSON, mirrors Iberis pattern).
Key format: **`Module.lang.key`** — e.g. `Auth.lang.login`, `Student.lang.title`, `shared.lang.save`.
Locale switching: `useConfigStore().setLang('ar')` — updates `i18n.global.locale`, `document.dir`, `document.lang`, and `localStorage`.
Arabic uses `font-arabic` (Noto Sans Arabic). RTL triggered by `[dir="rtl"]` in CSS.
Add new translation keys to **both** `fr.json` and `ar.json` at the same time.

#### UI Components
shadcn-vue pattern: components in `src/components/ui/` are hand-written (not generated).
They use `cn()` from `src/lib/utils.ts` for conditional class merging.

#### Status Badges
Pre-built badge classes in `main.css`:
```html
<span class="badge-paid">Payé</span>
<span class="badge-pending">En attente</span>
<span class="badge-overdue">En retard</span>
<span class="badge-partial">Partiel</span>
```

#### Currency Formatting
Always use `formatTND()` from `src/lib/utils.ts` — outputs `14 000,000 TND` (Tunisian locale, 3 decimals).

### Important Conventions

#### Import Paths
Always use `@/` alias:
```typescript
import ApiService  from '@/core/services/ApiService'
import JwtService  from '@/core/services/JwtService'
import { useAuthStore } from '@/stores/auth'
import { cn, formatTND } from '@/lib/utils'
```

#### Component Style
Use `<script setup lang="ts">` + Composition API. No Options API.

#### API Response Shape
```json
{ "status": { "code": 200, "message": "success" }, "data": { ... } }
```
`ApiService.get()` returns the full axios response — access payload via `response.data.data`.

#### Route Navigation
```typescript
router.push({ name: 'dashboard' })
router.push({ name: 'students' })
router.push({ name: 'login' })
```

### Backend API Reference
Base URL: `http://localhost/school-saas/public/v1`

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/login` | Login → returns `access_token` |
| GET | `/auth/me` | Get current user |
| POST | `/auth/logout` | Invalidate token |
| POST | `/auth/refresh` | Refresh expired JWT → returns new `access_token` |
| GET | `/students` | List students (filters: search, gender) |
| POST | `/students` | Create student |
| GET | `/students/{id}` | Get student detail |
| PUT | `/students/{id}` | Update student |
| DELETE | `/students/{id}` | Soft-delete student |
| GET | `/enrollments` | List enrollments |
| POST | `/enrollments` | Enroll student |
| GET | `/fee-structures` | List fee structures |
| POST | `/fee-structures` | Create fee structure |
| GET | `/payments` | List payments (filters: student_id, status) |
| POST | `/payments` | Create payment record |
| PATCH | `/payments/{id}/record` | Record a payment (amount_paid + method) |
| GET | `/payments/stats` | Financial summary (KPIs) |
| GET | `/payments/overdue` | List overdue payments |
| GET | `/payments/overdue-summary` | Overdue count + total outstanding |
| GET | `/payments/export` | Download payments as .xlsx |

### Environment
- Dev server: `http://localhost:5173`
- Laravel API: `http://localhost/school-saas/public` (WAMP, PHP 8.2.29, MySQL 8.4.7)
- Test credentials: `director@ecole-test.tn` / `password123`
- Node.js: v18.17.1 — use **Vite 5**, not Vite 6+ (requires Node 20+)
