# Stanique HSPT

A small practice site for the HSPT: one 15-minute timed session a day, every miss explained.

- Static site, no build step. Preview: `python3 -m http.server 8765` then open http://localhost:8765
- Tests: `npm test` (Node 20+)
- `js/gen_quant.js`, `js/gen_math.js`: generated number and math questions
- `js/gen_verbal.js`: questions built from `data/verbal.json`, `data/language.json`, `data/reading.json` (all original content)
- `js/engine.js`: session assembly and scoring; `js/app.js`: screens; `js/store.js`: on-device storage
- `js/cloud.js`: Google sign-in and saved progress (loaded only for signed-in learners)
- `js/config.js`: site settings (open access, price, payment link, public backend address and key)
- `sql/001_init.sql`: backend tables and functions

HSPT is a registered trademark of Scholastic Testing Service, Inc., which is not affiliated with this site.
