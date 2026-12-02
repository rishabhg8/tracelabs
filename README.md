# TraceLab

TraceLab is a browser-based hiring assessment MVP where candidates investigate a broken AI agent (bug report, system prompt, tools, and execution trace), submit a root-cause diagnosis, and employers review a deterministic scored report and investigation replay.

## Running locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

To run the scoring unit tests:

```bash
npx --yes tsx --test src/lib/scoring.test.ts
```

To verify TypeScript strict type-checking and build the production bundle:

```bash
npm run lint
npm run build
```

### Optional AI judge

If `VITE_GEMINI_API_KEY` is provided in the build environment (e.g. `.env`), the Employer Dashboard displays a **Use AI judge** toggle (default `OFF`). When enabled, `src/lib/judge.ts` evaluates `whatFailed` and `proposedFix` with `gemini-4-hydrogen` and replaces only the explanation, clarity, and fix components while keeping category, evidence, investigation, and step-reference scoring rule-based. On any error or missing key, scoring falls back silently to rule-based scoring with a note in the report.

## Deploying the static build to Google Cloud

Build the static assets into `dist/`:

```bash
npm run build
```

### Option A: Firebase Hosting

```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # set public directory to "dist", configure as SPA: No/Yes (HashRouter works with static hosting)
firebase deploy --only hosting
```

### Option B: Google Cloud Storage bucket

```bash
gsutil mb -l us-central1 gs://your-tracelab-bucket
gsutil -m cp -r dist/* gs://your-tracelab-bucket/
gsutil web set -m index.html -e index.html gs://your-tracelab-bucket
gsutil iam ch allUsers:objectViewer gs://your-tracelab-bucket
```

## Assumptions

1. **Tool descriptions for Cases 2 & 3**: Section 8.2 (`search_flights`, `book_flight`) and Section 8.3 (`read_inbox`, `read_email`, `send_email`) list parameter schemas without explicit tool description strings; concise descriptions matching the tool names were added to satisfy `ToolDef.description`.
2. **Array step content in Case 3 (`s4`)**: `case-hijacked-inbox` step `s4` has an array `content` while `Step.content` in Section 3 is typed `Record<string, unknown> | string`. The exact array is preserved at runtime and cast cleanly in `src/data/cases.ts` so `src/types.ts` remains identical to Section 3 under `strict: true`.
3. **Demo candidate metadata & determinism**: `seedDemoData` uses fixed IDs (`demo-ava-menon`, `demo-rohan-das`, `demo-sam-lee`) so clicking **Load demo data** multiple times is idempotent, and generates `session_start`, `step_open`, `panel_view`, `annotation`, and `submit` events at 9, 6, and 2 minutes respectively.
4. **Telemetry persistence on navigation**: Telemetry batches flush to `localStorage` every 5 seconds, on annotation save, on `pagehide`/`beforeunload`/unmount, and on submit so rapid reloads do not drop logged events.
5. **No-backend AI judge key**: Because this MVP runs strictly in the browser with no backend, `src/lib/judge.ts` reads `import.meta.env.VITE_GEMINI_API_KEY` and hides the Settings toggle when absent.

## Acceptance tests (Section 11)

| # | Acceptance test | Status |
|---|---|---|
| 1 | Fresh load shows Landing with no console errors. | PASS |
| 2 | Load demo data creates 3 submitted rows; scores are within the expected ranges in 8.4 (Ava: 100, Rohan: 30, Sam: 0). | PASS |
| 3 | Creating an assessment produces a working candidate link that opens the brief. | PASS |
| 4 | The Start button is disabled until the consent box is ticked. | PASS |
| 5 | In the workspace, selecting steps logs events; pinned steps appear as chips in the diagnosis form. | PASS |
| 6 | Refreshing the workspace keeps the timer (does not reset) and restores the draft. | PASS |
| 7 | Submit validates required fields, then shows the done page; the candidate cannot reopen the workspace afterwards. | PASS |
| 8 | The report shows score, four bars, flags, answer vs. key, evidence chips, and a replay table. | PASS |
| 9 | A submission with the correct category and explanation but no pinned steps scores 0 on evidence. | PASS |
| 10 | Selecting a red-herring step lowers the evidence score by 3 and adds the flag. | PASS |
| 11 | With the AI judge off or the key missing, scoring never throws. | PASS |
| 12 | Timer reaching zero auto-submits. | PASS |
| 13 | Reset all data empties storage after confirmation. | PASS |
| 14 | Production build succeeds, with no TypeScript errors under strict. | PASS |
