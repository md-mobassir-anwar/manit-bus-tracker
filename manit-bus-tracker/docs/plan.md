# MANIT Bus Tracker — Project Plan

> Version 1 plan. No code yet. Written in easy English for a beginner on Windows.
> Keep this file in your GitHub repo at `docs/plan.md`. Give it to Lovable, v0, Antigravity or Codex before you ask for each step.

---

## 0. Quick summary

- **What:** A website that shows MANIT Bhopal college buses live on a map.
- **Type:** A student project. Hosting must be free.
- **Who uses it:**
  - **Students** have **no login**. Anyone with the link can see the live map, routes, stops and bus timings. Students never see any driver personal details.
  - **Drivers** log in, start and end a trip, and share phone GPS while the trip runs.
  - **Admins** log in and manage buses, routes, stops, timings and drivers.
- **Staff login:** drivers and admins log in with **email + password** or **Google**. Only emails that an admin already added can log in. Nobody can sign up on their own.
- **Stack:** React + Vite + TypeScript (frontend, client-side only), Node.js + Express (backend), Socket.IO (live updates), MySQL (database), Leaflet + OpenStreetMap (map).
- **Not used:** Next.js, Supabase, Lovable Cloud.
- **Data for now:** the real number of buses, routes and stops is not confirmed, so we use **sample data** until it is.

### Decisions made

1. Students: no login, public pages, no student accounts.
2. Three student pages: **Live Map**, **Routes and Stops**, **Bus Timings**.
3. Drivers and admins: email + password or Google, only for admin-added emails.
4. Faculty features: **version 2**.
5. Hosting: free.
6. Sample data until real bus, route and stop details are known.

## 1. How the work is split

| Phase | Tool | What happens |
|---|---|---|
| A. Frontend with fake data | Lovable or v0 | Build all screens. Data comes from a fake data file. |
| B. Move to your computer | Git + Antigravity or Codex | Clone the GitHub repo and move the frontend into a `client/` folder. |
| C. Backend | Antigravity or Codex | Build Express, MySQL, login and APIs in a `server/` folder. |
| D. Live tracking | Antigravity or Codex | Add Socket.IO and driver GPS. |
| E. Go live | Free hosting | Deploy, test with one real bus, then all buses. |

**Important rules for Phase A (Lovable/v0):**
- Tell the tool: *"Do not use Supabase, Lovable Cloud, Next.js or any backend. Use only fake data from `src/data/mock.ts`."*
- All data must go through one file: `src/services/api.ts`. Screens never read `mock.ts` directly. Later you only change `api.ts` to call the real server, and the screens keep working.
- Connect the project to GitHub from the start, so every change is saved.
- When you move to Phase B, **stop editing in Lovable/v0**. Editing in two places causes conflicts.

**Tips for free AI plans:**
- Ask for **one small step per prompt** (use the steps in Section 10).
- Paste the matching part of this plan into the prompt.
- After each step: run the test, then commit to Git. If the AI breaks something, you can go back.
- If you run out of credits, wait for the reset, or do the step in another tool using the same repo.

---

## 2. Features

### 2.1 Student (public, no login)
- **Live Map:** all running buses on an OpenStreetMap map centred on MANIT. Bus icons move every few seconds without reloading.
- Tap a bus to see **bus number, route, next stop and last updated time**. Nothing about the driver.
- Filter the map by route.
- Grey "offline" icon when a bus has not sent GPS for more than 60 seconds.
- **Routes and Stops:** list of routes; open a route to see its path and stops in order; search stops by name; optional "near me" (student must allow location).
- Rough arrival time (ETA) at a stop, always labelled "approx."
- **Bus Timings:** a timetable of departure times per route (for example "R1 – leaves MANIT 8:00, 9:30, 17:15").
- Works well on mobile phones.

### 2.2 Driver
- Log in with email + password or Google. Only emails an admin added work.
- See the bus and route assigned for today (or choose from the buses an admin allowed).
- Big **Start trip** button. The phone starts sending GPS every 5 seconds.
- Status panel: GPS on/off, accuracy, last time sent, internet status.
- Keep the screen awake during the trip (Wake Lock), with a warning if it fails.
- Big **End trip** button with a "Are you sure?" check.
- If the internet drops, keep the last few points and send them when it comes back.

### 2.3 Admin
- Log in with email + password or Google. Only emails an admin added work.
- Dashboard: running trips now, buses online, buses offline.
- Buses: add, edit, turn off.
- Stops: add by clicking on the map, edit name and position, turn off.
- Routes: add, edit, set colour, pick stops and put them in order (drag and drop), set "minutes from start" for each stop.
- Drivers: add, edit, reset password, block.
- Assign a driver to a bus and route.
- Bus Timings: add, edit and remove departure times for each route.
- Staff accounts: add admin emails, block a driver or admin.
- Trip history: past trips with start time, end time and driver.
- Force-end a trip (if a driver forgets to end it).

### 2.4 Not in version 1 (ideas for later)
- Faculty features (version 2).
- Push notifications ("bus is 5 minutes away").
- Announcements board.
- Seat count / crowd level.
- Hindi language.
- Native Android app.

---

## 3. Screens

### Shared
| Screen | Path | Notes |
|---|---|---|
| Staff login | `/staff/login` | For drivers and admins. Email + password, or "Sign in with Google". Error if the email was not added by an admin. |
| Not allowed | `/403` | Driver opens an admin page, etc. |
| Not found | `/404` | |
| Offline banner | (all pages) | Shows when the internet is gone. |

### Student (public, no login) — exactly three pages
| Screen | Path | Notes |
|---|---|---|
| Live Map | `/` | Full-screen map, moving buses, route filter. Tap a bus → bottom sheet with bus number, route, next stop, last updated. |
| Routes and Stops | `/routes` | Route list → route detail (path on map, stops in order, live buses). Stop search and "near me" on the same page. |
| Bus Timings | `/timings` | Timetable per route, with today's next departure highlighted. |

A bottom navigation bar links the three pages on phones.

### Driver
| Screen | Path | Notes |
|---|---|---|
| Driver home | `/driver` | Today's bus and route, Start trip button, GPS permission help. |
| Active trip | `/driver/trip` | Big status, small map, End trip button. |

### Admin
| Screen | Path | Notes |
|---|---|---|
| Dashboard | `/admin` | Counts + small live map. |
| Buses | `/admin/buses` | Table + add/edit form. |
| Stops | `/admin/stops` | Map + table. Click map to add a stop. |
| Routes | `/admin/routes` | Table. |
| Route editor | `/admin/routes/:id` | Stop order (drag), colour, minutes from start. |
| Drivers | `/admin/drivers` | Table + add/edit + reset password. |
| Assignments | `/admin/assignments` | Which driver drives which bus on which route. |
| Bus Timings | `/admin/timings` | Departure times per route. |
| Staff accounts | `/admin/staff` | Add allowed emails for admins/drivers, block. |
| Trip history | `/admin/trips` | Filter by date, bus, driver. |

---

## 4. Database tables (MySQL)

All tables use `id INT AUTO_INCREMENT PRIMARY KEY`, plus `created_at` and `updated_at`, unless written differently.

### `users` (only drivers and admins — students have no accounts)
| Column | Type | Notes |
|---|---|---|
| name | VARCHAR(100) | |
| email | VARCHAR(150) UNIQUE | Lower case. Added by an admin. This is the "allowed list". |
| phone | VARCHAR(15) NULL | Never sent to public APIs. |
| role | ENUM('driver','admin') | |
| password_hash | VARCHAR(255) NULL | NULL if the person only uses Google. |
| google_sub | VARCHAR(64) NULL UNIQUE | Google account ID, saved on first Google login. |
| is_active | BOOLEAN DEFAULT TRUE | Admin can block. |
| token_version | INT DEFAULT 0 | Add 1 to log the user out everywhere. |
| last_login_at | DATETIME NULL | |

### `buses`
| Column | Type | Notes |
|---|---|---|
| bus_number | VARCHAR(20) UNIQUE | e.g. "MANIT-07" |
| registration_no | VARCHAR(20) NULL | e.g. "MP04 XX 1234" |
| capacity | INT NULL | |
| is_active | BOOLEAN DEFAULT TRUE | |

### `stops`
| Column | Type | Notes |
|---|---|---|
| name | VARCHAR(100) | |
| landmark | VARCHAR(150) NULL | |
| lat | DECIMAL(9,6) | |
| lng | DECIMAL(9,6) | |
| is_active | BOOLEAN DEFAULT TRUE | |

### `routes`
| Column | Type | Notes |
|---|---|---|
| code | VARCHAR(20) UNIQUE | e.g. "R1" |
| name | VARCHAR(100) | e.g. "MANIT → MP Nagar" |
| color | CHAR(7) | e.g. "#2563EB" |
| is_active | BOOLEAN DEFAULT TRUE | |

### `route_stops` (which stops are on a route, and in what order)
| Column | Type | Notes |
|---|---|---|
| route_id | FK → routes.id | |
| stop_id | FK → stops.id | |
| stop_order | INT | 1, 2, 3 … |
| minutes_from_start | INT NULL | For simple ETA. |
| | | UNIQUE (route_id, stop_order) |

### `assignments` (who drives which bus on which route)
| Column | Type | Notes |
|---|---|---|
| driver_id | FK → users.id | Must have role driver. |
| bus_id | FK → buses.id | |
| route_id | FK → routes.id | |
| is_active | BOOLEAN DEFAULT TRUE | |

### `timings` (Bus Timings page)
| Column | Type | Notes |
|---|---|---|
| route_id | FK → routes.id | |
| departure_time | TIME | e.g. 08:00 |
| from_stop_id | FK → stops.id | Where the bus leaves from. |
| days | SET('mon','tue','wed','thu','fri','sat','sun') | |
| note | VARCHAR(100) NULL | e.g. "Exam days only" |

### `trips`
| Column | Type | Notes |
|---|---|---|
| bus_id | FK → buses.id | |
| route_id | FK → routes.id | |
| driver_id | FK → users.id | |
| status | ENUM('running','ended','force_ended') | |
| started_at | DATETIME | |
| ended_at | DATETIME NULL | |

Rule: only **one running trip per bus** and **one running trip per driver**. The server checks this.

### `trip_locations` (GPS history)
| Column | Type | Notes |
|---|---|---|
| id | BIGINT AUTO_INCREMENT | Big table, so BIGINT. |
| trip_id | FK → trips.id | INDEX (trip_id, recorded_at) |
| lat | DECIMAL(9,6) | |
| lng | DECIMAL(9,6) | |
| accuracy_m | SMALLINT NULL | |
| speed_kmh | SMALLINT NULL | |
| heading | SMALLINT NULL | 0–359 |
| recorded_at | DATETIME(3) | Time on the phone. |

Delete rows older than 30 days (a small daily job), so the free database does not fill up.

### `bus_live` (latest position only, fast to read)
| Column | Type | Notes |
|---|---|---|
| bus_id | PK, FK → buses.id | One row per bus. |
| trip_id | FK → trips.id NULL | |
| lat, lng, speed_kmh, heading | | |
| updated_at | DATETIME(3) | Used to show "offline". |

### `audit_logs` (who changed what)
| Column | Type | Notes |
|---|---|---|
| user_id | FK → users.id | |
| action | VARCHAR(50) | e.g. "route.update" |
| details | JSON NULL | |

---

## 5. REST APIs (Express)

- Base path: `/api`. All answers are JSON.
- Error format: `{ "error": { "code": "NOT_ALLOWED", "message": "..." } }`
- 🔒 = must be logged in. Role in brackets.

### Health
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/api/health` | anyone | Returns `{ ok: true }`. |

### Staff auth (drivers and admins)
| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | anyone | Body `{ email, password }`. Works only for active, admin-added emails. Sets login cookie. |
| POST | `/api/auth/google` | anyone | Body `{ idToken }` from "Sign in with Google". Server checks the token with Google, then checks the email is in `users`. Sets login cookie. |
| POST | `/api/auth/logout` | 🔒 staff | Clears cookie. |
| GET | `/api/auth/me` | 🔒 staff | Returns `{ id, name, email, role }`. |

### Public (students, no login)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/public/routes` | All active routes. |
| GET | `/api/public/routes/:id` | Route + stops in order. |
| GET | `/api/public/stops?search=` | Stops list / search. |
| GET | `/api/public/stops/:id` | Stop + routes passing here + approx. ETA. |
| GET | `/api/public/live/buses` | Latest position of every running bus (first load before Socket.IO). |
| GET | `/api/public/timings?routeId=` | Bus timetable. |

Public answers contain **only** bus number, route, position, next stop and times. Never driver name, phone, email or user ID.

### Driver
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/api/driver/assignment` | 🔒 driver | My bus and route. |
| GET | `/api/driver/trip` | 🔒 driver | My running trip (or null). |
| POST | `/api/driver/trip/start` | 🔒 driver | Starts a trip for my assignment. |
| POST | `/api/driver/trip/end` | 🔒 driver | Ends my running trip. |
| POST | `/api/driver/trip/locations` | 🔒 driver | Backup way to send GPS points (a list) if Socket.IO fails. |

### Admin
| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/api/admin/buses` | List / add buses |
| PATCH/DELETE | `/api/admin/buses/:id` | Edit / turn off (soft delete) |
| GET/POST | `/api/admin/stops` | List / add stops |
| PATCH/DELETE | `/api/admin/stops/:id` | Edit / turn off |
| GET/POST | `/api/admin/routes` | List / add routes |
| PATCH/DELETE | `/api/admin/routes/:id` | Edit / turn off |
| PUT | `/api/admin/routes/:id/stops` | Replace the full stop order `[{ stopId, minutesFromStart }]` |
| GET/POST | `/api/admin/drivers` | List / add drivers |
| PATCH | `/api/admin/drivers/:id` | Edit / block |
| POST | `/api/admin/drivers/:id/reset-password` | New temporary password |
| GET/POST | `/api/admin/assignments` | List / add |
| PATCH/DELETE | `/api/admin/assignments/:id` | Edit / remove |
| GET/POST | `/api/admin/timings` | List / add timings |
| PATCH/DELETE | `/api/admin/timings/:id` | Edit / remove |
| GET/POST | `/api/admin/staff` | List / add allowed admin emails |
| PATCH | `/api/admin/staff/:id` | Block / unblock |
| GET | `/api/admin/trips?from=&to=&busId=` | Trip history |
| POST | `/api/admin/trips/:id/force-end` | End a stuck trip |
| GET | `/api/admin/stats` | Dashboard counts |

All `/api/admin/*` routes: 🔒 admin only.

---

## 6. Socket.IO events

- **Students** connect without login and can only **listen** (join live rooms). They cannot send locations.
- **Drivers/admins** connect with the same login cookie as the API. Only a logged-in driver can send `driver:location`.
- **Rooms** (groups of listeners):
  - `live:all` — every student watching the main map.
  - `live:route:<routeId>` — students watching one route.
  - `admin` — admins.

### Client → Server
| Event | Sent by | Data | Server does |
|---|---|---|---|
| `live:subscribe` | anyone | `{ routeId? }` | Joins `live:all` or `live:route:<id>`. Replies (ack) with the current bus list. |
| `live:unsubscribe` | anyone | `{ routeId? }` | Leaves the room. |
| `driver:location` | driver | `{ tripId, lat, lng, accuracy, speed, heading, recordedAt }` | Checks the trip belongs to this driver and is running. Checks the point makes sense. Saves it. Sends `bus:location`. Replies (ack) `{ ok: true }` or an error. |

### Server → Client
| Event | Sent to | Data |
|---|---|---|
| `bus:location` | `live:all`, `live:route:<id>`, `admin` | `{ busId, busNumber, routeId, tripId, lat, lng, heading, speed, updatedAt }` |
| `trip:started` | same rooms | `{ tripId, busId, routeId, startedAt }` |
| `trip:ended` | same rooms | `{ tripId, busId }` → remove the bus from the map |
| `bus:offline` | same rooms | `{ busId, lastSeenAt }` → grey icon (no GPS for 60 s) |
| `driver:trip-force-ended` | that driver only | `{ tripId }` → driver screen stops sending |

### Rules
- Driver sends GPS every **5 seconds**, but only if it moved more than ~10 m or 15 seconds passed.
- Server ignores a point if: accuracy worse than 100 m, outside the Bhopal area box, time is in the future, or the jump would need a speed above 120 km/h.
- Server limits each driver to about 1 message per 2 seconds.
- Save every point to `trip_locations`, update `bus_live`.
- Public events never include driver details.
- Limit public socket connections per IP (for example 20) so nobody can flood the server.

---

## 7. Folder structure

During **Phase A** (Lovable/v0) the frontend sits in the repo root, because these tools work from the root. In **Phase B** you move it into `client/`.

Final structure:

```
manit-bus-tracker/
├─ docs/
│  └─ plan.md
├─ client/                      # React + Vite
│  ├─ public/
│  ├─ src/
│  │  ├─ assets/
│  │  ├─ components/            # BusMarker, BusDetailsSheet, MapView, BottomNav…
│  │  ├─ pages/
│  │  │  ├─ public/             # LiveMap, RoutesAndStops, BusTimings
│  │  │  ├─ auth/               # StaffLogin
│  │  │  ├─ driver/
│  │  │  └─ admin/
│  │  ├─ layouts/               # PublicLayout, DriverLayout, AdminLayout
│  │  ├─ services/
│  │  │  ├─ api.ts              # The ONLY place that gets data
│  │  │  └─ socket.ts           # Socket.IO connection
│  │  ├─ data/
│  │  │  └─ mock.ts             # Fake data (Phase A only)
│  │  ├─ hooks/                 # useAuth, useLiveBuses, useDriverGps
│  │  ├─ types/                 # Bus, Route, Stop, Timing, Trip, User
│  │  ├─ utils/                 # distance, time format
│  │  ├─ App.tsx
│  │  └─ main.tsx
│  ├─ .env.example              # VITE_API_URL=http://localhost:4000
│  ├─ index.html
│  ├─ package.json
│  └─ vite.config.ts
├─ server/                      # Node + Express + Socket.IO
│  ├─ src/
│  │  ├─ config/                # env.js, db.js
│  │  ├─ middleware/            # auth.js, requireRole.js, rateLimit.js, errorHandler.js
│  │  ├─ routes/                # auth.js, public.js, driver.js, admin.js
│  │  ├─ controllers/
│  │  ├─ services/              # authService, googleAuth, tripService, etaService
│  │  ├─ validators/            # input rules (zod)
│  │  ├─ socket/                # index.js, liveHandlers.js, driverHandlers.js
│  │  ├─ jobs/                  # cleanupOldLocations.js, offlineChecker.js
│  │  ├─ app.js                 # Express app
│  │  └─ server.js              # Starts HTTP + Socket.IO
│  ├─ db/
│  │  ├─ migrations/            # 001_users.sql, 002_buses.sql …
│  │  └─ seeds/                 # sample stops, routes, first admin
│  ├─ tests/
│  ├─ .env.example              # PORT, DB_*, JWT_SECRET, GOOGLE_CLIENT_ID, CLIENT_URL
│  └─ package.json
├─ .gitignore                   # node_modules, .env, dist
└─ README.md                    # How to run on Windows
```

---

## 8. Security

### 8.1 Who can log in
- **Students do not log in.** Public pages and public APIs show only bus, route, stop, position and timing data.
- **Drivers and admins only.** There is no sign-up page.
- An admin adds a person's email and role first. That email list is the only way in.
- **Email + password:** password 8+ characters, saved with `bcrypt`. New staff get a temporary password and must change it on first login.
- **Google:** the page uses "Sign in with Google" (Google Identity Services, free). The server checks the Google ID token with `google-auth-library` (right `GOOGLE_CLIENT_ID`, email verified), then checks the email exists in `users` and is active. Unknown email → "Not allowed".
- The first admin is made by a seed script on the server, not by a web page.
- Optional: limit Google logins to a list of domains later, if MANIT staff emails are used.

### 8.2 Sessions
- JWT inside an **httpOnly, Secure, SameSite** cookie (JavaScript in the page cannot read it).
- Staff sessions last 12 hours.
- JWT holds `userId`, `role`, `tokenVersion`. Server checks `is_active` and `token_version`, so blocking works at once.

### 8.3 Roles and public data
- Middleware `requireRole('driver')` / `requireRole('admin')` on every staff route.
- The frontend hides pages by role, but **the server is the real guard**.
- A driver can only send GPS for **their own running trip**.
- Public APIs and public Socket.IO events use a separate "public" format with no driver name, phone, email or ID. Test this (see step G2).

### 8.4 Common protections
- `helmet` for safe HTTP headers.
- CORS: only allow your frontend URL.
- `express-rate-limit`: login 10 tries per 15 min per IP; public APIs about 120 requests per minute per IP.
- Check all input with `zod` (types, lengths, lat/lng ranges).
- Use `mysql2` with `?` placeholders only — never join user text into SQL.
- Secrets only in `.env`. `.env` is in `.gitignore`. Commit only `.env.example`.
- HTTPS everywhere in production (phone GPS **needs** HTTPS).
- Do not send error details (stack traces) to users in production.
- Log admin changes in `audit_logs`.

### 8.5 Privacy
- Driver location is shared **only while a trip is running**. When the trip ends, the phone stops sending.
- Students never see driver name, phone, email or ID.
- Students have no accounts, so no student personal data is stored.
- Delete GPS history after 30 days.
- Write a short privacy note on the public pages and the staff login page.

---

## 9. Testing tools on Windows

- **Node.js LTS**, **Git for Windows**, **MySQL** (MySQL Installer, or XAMPP which includes MySQL/MariaDB), **VS Code / Antigravity**.
- Use **PowerShell** for commands.
- **API testing:** Thunder Client (VS Code extension) or Postman.
- **Database viewing:** MySQL Workbench or HeidiSQL.
- **Fake GPS on laptop:** Chrome DevTools → ⋮ → More tools → Sensors → Location.
- **Real phone test from your laptop:** phone GPS needs HTTPS, so use a free tunnel (Cloudflare quick tunnel `cloudflared` or ngrok) to get an `https://` link.

---

## 10. Build steps (very small, each with a test)

Do them in order. **After each test passes → `git commit`.**

### Phase 0 — Setup
| # | Step | Test |
|---|---|---|
| 0.1 | Install Node.js LTS. | `node -v` and `npm -v` show versions. |
| 0.2 | Install Git and make a GitHub account. | `git --version` works. |
| 0.3 | Install MySQL (or XAMPP). | Log in to MySQL Workbench/HeidiSQL. |
| 0.4 | Make an empty GitHub repo `manit-bus-tracker`. | Repo page opens on GitHub. |

### Phase A — Frontend with sample data (Lovable or v0)
| # | Step | Test |
|---|---|---|
| A1 | **Live Map page only:** client-side React + Vite + TypeScript, Leaflet + OSM, centred on MANIT. 3 sample buses on 2 sample routes with stops, moving slowly. Tap a bus → number, route, next stop, last updated. All data through `src/services/api.ts`. | Map opens on MANIT; 3 buses move; tapping a bus shows the 4 details; works in phone view (360 px). |
| A2 | Route filter on the Live Map + grey "offline" icon after 60 s without updates. | Pick one route → only its buses show. Make one sample time old → icon turns grey. |
| A3 | Routes and Stops page (route list, route detail, stop search). | Route line in route colour; stops in order; search filters. |
| A4 | Bus Timings page (sample timetable, next departure highlighted). | Today's next time is highlighted. |
| A5 | Bottom navigation for the 3 public pages. | You can move between all 3 pages on a phone. |
| A6 | Staff login page UI (email + password, "Sign in with Google" button — not working yet). Fake role switch for testing (Phase A only). | Picking "admin" opens `/admin`; picking "driver" cannot open `/admin`. |
| A7 | Driver home + active trip screen (Start/End, fake GPS status). | Start → shows "Sending"; End asks to confirm. |
| A8 | Admin dashboard + Buses table with add/edit (in memory). | Add a bus → it shows in the table. |
| A9 | Admin Stops (click map to add) + Routes + Route editor (drag order). | New stop appears; reordering changes the list. |
| A10 | Admin Timings, Drivers, Assignments, Staff accounts, Trip history. | Each page shows sample rows. |
| A11 | Mobile check of all pages. | At 360 px wide nothing overflows. |
| A12 | **Freeze:** last commit from Lovable/v0. Stop editing there. | GitHub has the latest code. |

### Phase B — Move to your computer
| # | Step | Test |
|---|---|---|
| B1 | `git clone` the repo. Open in Antigravity/Codex. | Folder opens. |
| B2 | Move the frontend into `client/`. Add `docs/plan.md`, `.gitignore`, `README.md`. | `cd client`, `npm install`, `npm run dev` → app opens at `localhost:5173`. |
| B3 | Remove any Supabase/Lovable Cloud packages if a tool added them. | Search the code for "supabase" → no results. App still runs. |

### Phase C — Backend basics
| # | Step | Test |
|---|---|---|
| C1 | Make `server/` with Express. `GET /api/health`. | Open `localhost:4000/api/health` → `{ "ok": true }`. |
| C2 | Add `.env`, `.env.example`, helmet, CORS, JSON error handler. | Wrong URL returns JSON 404, not HTML. |
| C3 | Create MySQL database `manit_bus`. Connect with `mysql2`. | Health check also says `db: "ok"`. |
| C4 | Migration for `users`. | Table visible in Workbench. |
| C5 | Migrations for `buses`, `stops`, `routes`, `route_stops`, `timings`, `assignments`. | Tables visible. |
| C6 | Migrations for `trips`, `trip_locations`, `bus_live`, `audit_logs`. | Tables visible with correct foreign keys. |
| C7 | Seed script: the same sample stops, routes, buses and timings as the frontend, plus the first admin. | `SELECT * FROM stops` shows the data. |

### Phase D — Public data first, then staff login
| # | Step | Test |
|---|---|---|
| D1 | Public APIs: routes, stops, timings, live buses. | Open each URL in the browser → JSON with no driver fields. |
| D2 | Change `api.ts` so the 3 public pages use the real API. | Pages show DB data. Change a stop name in DB → page shows it after refresh. |
| D3 | `POST /api/auth/login` with bcrypt, only active admin-added emails. | Seed admin logs in. Wrong password → 401. Unknown email → 401. |
| D4 | `GET /api/auth/me` + auth middleware + logout. | Without cookie → 401. With cookie → your user. After logout → 401. |
| D5 | `requireRole` middleware. | Driver calling `/api/admin/stats` → 403. |
| D6 | Google sign-in: create a free Google OAuth Client ID; `POST /api/auth/google`. | Added email → logged in. Google account not in the list → "Not allowed". |
| D7 | Connect the staff login page; remove the fake role switch. | Real login works; refresh keeps you logged in; blocked user is logged out at once. |

### Phase E — Admin data
| # | Step | Test |
|---|---|---|
| E1 | Admin buses API + page. | Add a bus in the UI → it stays after refresh. |
| E2 | Admin stops API + page. | Stop added by map click is saved in DB. |
| E3 | Admin routes + `PUT /routes/:id/stops` + page. | Reorder stops → refresh → order is kept. |
| E4 | Admin timings API + page. | New time appears on the public Bus Timings page. |
| E5 | Admin drivers/staff + reset password + page. | A new driver email can log in; a removed one cannot. |
| E6 | Assignments API + page. | Driver's assignment shows in `GET /api/driver/assignment`. |
| E7 | Remove `mock.ts` from all pages. | Search code: no page imports mock. |

### Phase F — Trips and live tracking
| # | Step | Test |
|---|---|---|
| F1 | `POST /driver/trip/start` and `/end` with "one running trip per bus/driver" rule. | Start twice → second one fails. End → status `ended`. |
| F2 | Add Socket.IO to the server. Public connections can only listen; driver connections use the login cookie. | Public socket can subscribe but its `driver:location` is refused. Logged-in driver can send. |
| F3 | `live:subscribe` + ack with current buses. | Browser console shows the list after subscribe. |
| F4 | `driver:location` handler: checks, save to `trip_locations` + `bus_live`, emit `bus:location`. | Send a fake point from a test script → row in DB → student map icon moves. |
| F5 | Point checks (accuracy, Bhopal box, speed jump, rate limit). | A point in Delhi is rejected with an error ack. |
| F6 | `trip:started` / `trip:ended` events. | Start trip → bus appears on student map; end → it disappears. |
| F7 | Offline checker job (every 15 s) → `bus:offline`. | Stop sending for 60 s → icon turns grey. |
| F8 | Driver page: real GPS with `watchPosition`, send every 5 s. | Chrome Sensors fake location → student map moves. |
| F9 | Wake Lock + GPS/internet status on driver page. | Status shows "GPS off" when permission is denied. |
| F10 | Offline queue on driver phone + `POST /driver/trip/locations` backup. | Turn Wi-Fi off 30 s, then on → missed points arrive in DB. |
| F11 | Simple ETA: distance to stop ÷ recent average speed (fallback: `minutes_from_start`). | ETA number goes down as the bus gets closer. |
| F12 | Admin force-end trip + `driver:trip-force-ended`. | Driver screen shows "Trip ended by admin" and stops sending. |
| F13 | Real phone test through an HTTPS tunnel. | Walk around with the phone → laptop map follows. |

### Phase G — Polish and safety
| # | Step | Test |
|---|---|---|
| G1 | Loading, empty and error states on every page. | Stop the server → pages show friendly error, no blank screen. |
| G2 | Rate limits; helmet/CORS; **public data check**. | Search every public API answer and socket event for "driver", "phone", "email" → nothing found. |
| G3 | Cleanup job: delete `trip_locations` older than 30 days. | Insert an old row → run job → row gone. |
| G4 | Audit logs for admin actions. | Edit a bus → row in `audit_logs`. |
| G5 | PWA: app icon + "Add to home screen". | Install on a phone; it opens like an app. |
| G6 | A few automated tests (server: Vitest/Jest + Supertest) for login and role checks. | `npm test` passes. |
| G7 | Privacy note + "About" page. | Visible on login page. |

### Phase H — Deploy (free options, choose later)
| # | Step | Test |
|---|---|---|
| H1 | Pick a free MySQL host (for example Aiven free MySQL or TiDB Cloud Serverless, which is MySQL-compatible). Run migrations + seeds. | Server on your laptop can connect to it. |
| H2 | Deploy server (for example Render free web service). Set env variables there. | `https://<server>/api/health` → ok. |
| H3 | Deploy client (for example Netlify, Vercel or Cloudflare Pages as a static Vite site). Set `VITE_API_URL`. | Site opens on HTTPS and login works. |
| H4 | Cookie + CORS settings for two domains (or both under one domain). Add the live site to Google OAuth "Authorised JavaScript origins". | Staff login (password and Google) stays after refresh on the live site. |
| H5 | Keep-awake check: free servers may sleep after inactivity; plan for it (wake before trips, or a small paid plan later). | First open in the morning still works within ~1 minute. |
| H6 | Replace sample data with real buses, routes, stops and timings once they are confirmed. | Admin pages show the real data. |
| H7 | Pilot: 1 driver, 1 bus, 10 students for 1 week. | Collect problems; fix them. |
| H8 | Full launch for all buses. | All drivers can start trips; students see all buses. |

---

## 11. Done means

- Anyone with the link can see the 3 public pages without logging in.
- No public page, API or socket event shows driver personal details.
- Only admin-added emails can log in as driver or admin (password or Google).
- A driver cannot open admin pages or APIs.
- A bus on a real trip moves on the student map within ~5–10 seconds.
- Ending a trip removes the bus. No GPS for 60 s shows "offline".
- Admin can set up a new route with stops without touching code.
- Works on a cheap Android phone over mobile data.

---

## 12. Open questions

1. **Real data:** How many buses, routes and stops are there, and where are the stops? (Sample data until then.)
2. **Drivers:** Do drivers have smartphones with mobile data? Does each driver always drive the same bus and route?
3. **Google login:** Do drivers have Google (Gmail) accounts, or will most use email + password?
4. **Timings:** Who will give the bus timetable, and does it change on weekends or exam days?
