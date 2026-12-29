@AGENTS.md

## Claude Code specifics

- Read the repo map in AGENTS.md before searching. Do not open whole source files or directories to orient yourself.
- Run only the checks relevant to the change while working. Say which you skipped and why.
- Do not run the full `test:parity` unless asked or the change touches routing.
- Plan before touching the Worker (`frontend/worker/`) or the snapshot pipeline (`export_snapshot.mjs`, `verify_release_snapshot.mjs`, `public/data/`).
- Never open `.env`, `.dev.vars`, or `backend/.env`.
- Commit and push only when the person you work for asks. Be direct, avoid unnecessary questions, and flag discrepancies.
