# MANIT Bus Tracker — Live Map (step A1)

A plain **React + Vite + TypeScript** website (client-side only, no TanStack Start, no Next.js, no backend).
It shows the public **Live Map** with **sample data**: 3 buses moving slowly on 2 routes around MANIT Bhopal.
Map: **Leaflet + OpenStreetMap**. Full plan: [`docs/plan.md`](docs/plan.md).

## Run it on Windows

1. Install **Node.js LTS** (version 22 or newer) from https://nodejs.org. Use the default options.
2. Open **PowerShell** in the project folder
   (in File Explorer open the `manit-bus-tracker` folder, click the address bar, type `powershell`, press Enter).
3. Check Node:
   ```powershell
   node -v
   ```
   It must show `v22...` or higher (`v20.19` also works).
4. Install the libraries (only the first time, needs internet):
   ```powershell
   npm install
   ```
5. Start the page:
   ```powershell
   npm run dev
   ```
6. Open **http://localhost:5173** in Chrome. Press `Ctrl + C` in PowerShell to stop.

> If PowerShell says *"running scripts is disabled"* for `npm`, run this once and try again:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## How to test the page

| What to check | How | Expected |
|---|---|---|
| Map centre | Open the page | Map shows the MANIT Bhopal campus with OpenStreetMap credit at the bottom right. |
| Routes and stops | Look at the map | Blue line (R1) and orange line (R2) with white stop circles. Hover/tap a circle → stop name. |
| 3 buses | Look at the top bar | "R1 · 2 live" and "R2 · 1 live". Three bus pills on the map: 01, 02, 03. |
| Live movement | Watch for 10–20 s | Buses glide slowly along their lines. |
| Bus details | Click/tap a bus | Sheet shows bus number, route, next stop, last updated time ("just now" / "x s ago"). No driver details. |
| Close details | Tap ✕ or empty map | Sheet closes. |
| Phone view | Chrome → `F12` → phone icon (Toggle device toolbar) → pick e.g. "iPhone 12 Pro" or 360 px wide | Map fills the screen, details appear as a bottom sheet, nothing is cut off. |
| Real phone | Phone on the same Wi-Fi. `npm run dev` prints a "Network" address like `http://192.168.x.x:5173` → open it on the phone | Same page works on the phone. (Allow Node.js in Windows Firewall if asked.) |
| Build check | `npm run build` | Ends with "built in …" and no red errors. |

## Files

```
manit-bus-tracker/
├─ docs/plan.md                     Full project plan
├─ index.html                       Page shell (mobile viewport)
├─ package.json / package-lock.json Libraries and scripts
├─ tsconfig.json                    TypeScript settings
├─ vite.config.ts                   Vite settings (plain React, port 5173)
├─ .gitignore
├─ public/bus.svg                   Browser tab icon
└─ src/
   ├─ main.tsx                      Starts React, loads Leaflet CSS
   ├─ App.tsx                       Shows the Live Map page
   ├─ index.css                     All styles (mobile first)
   ├─ types/index.ts                Stop, Route, LiveBus shapes
   ├─ services/api.ts               THE ONLY place pages get data from
   ├─ data/mock.ts                  Sample routes, stops, buses
   ├─ data/simulator.ts             Fake movement (used only by api.ts)
   ├─ pages/public/LiveMapPage.tsx  The Live Map page
   ├─ components/BusMarker.tsx      Bus icon on the map
   ├─ components/BusDetailsSheet.tsx Bus details panel
   ├─ utils/geo.ts                  Distance and direction helpers
   └─ utils/time.ts                 "x s ago" and clock time
```

## Later (see docs/plan.md)
- Replace the functions inside `src/services/api.ts` with real API calls and Socket.IO. Pages do not change.
- Next steps: A2 (route filter + offline icon), A3 (Routes and Stops), A4 (Bus Timings).
- Sample stop names and positions are not real. Replace them when real data is confirmed.
