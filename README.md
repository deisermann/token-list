# RACI Pro (Electron)

Cross-platform offline RACI matrix desktop app built with Electron, React, Vite, Tailwind, and SQLite (better-sqlite3).

## Features
- Projects with sections and work items
- Roles/people management with avatar initials
- Per-project role ordering
- RACI matrix with keyboard shortcuts and color-coded pills
- Drag-and-drop for sections and rows
- Validation for Accountable/Responsible rules
- JSON import/export (formatVersion: 1) and CSV export
- SQLite persistence stored in the OS user data directory
- Secure Electron setup with `contextIsolation` enabled and preload-based IPC

## Getting started (Windows)

### Prerequisites
- Node.js 18+
- npm 9+
- Visual C++ Build Tools (required for `better-sqlite3` native build)

### Install
```bash
npm install
```

### Run in development
```bash
npm run dev
```
This starts the Vite renderer dev server, watches main/preload TypeScript, and launches Electron with hot reload.

### Build production bundles
```bash
npm run build      # builds renderer + main + preload
npm run package    # builds and then runs electron-builder to create installers/artifacts
```
Artifacts are output in the `dist/` directory created by `electron-builder`.

## Project structure
```
main/        - Electron main process and database layer
preload/     - contextBridge APIs exposed to renderer
renderer/    - React + Vite UI
shared/      - Shared types and zod schemas
```

## Security
- `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` in the BrowserWindow
- All filesystem and database access occurs in the main process through IPC handlers defined in preload
- Imported JSON is validated against a runtime zod schema before being persisted
