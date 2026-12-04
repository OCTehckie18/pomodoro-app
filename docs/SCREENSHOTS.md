# Screenshot checklist (save PNGs in docs/screenshots/ using the file names below)

## Stage 1 - Application
- 01-app-light.png     : http://localhost:8000 light theme, timer idle at 25:00
- 02-app-dark.png      : same page after clicking the theme toggle (dark)
- 03-app-running.png   : timer running (Pause button visible), a few tasks added, one ticked
- 04-app-break.png     : "Short break" tab selected (green accent)
- 05-settings.png      : Timer settings panel expanded
- 06-tests-frontend.png: terminal output of `npm test` (35 passed) in /frontend
- 07-lint-build.png    : terminal output of `npm run lint` + `npm run build`

## Stage 2 - Backend
- 08-health.png        : browser at http://localhost:8000/health
- 09-metrics.png       : browser at http://localhost:8000/metrics (show http_requests_total lines)
- 10-api-docs.png      : browser at http://localhost:8000/docs (Swagger UI)
- 11-tests-backend.png : terminal output of `pytest -v` in /backend (8 passed)
