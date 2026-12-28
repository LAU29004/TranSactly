# CentFluence assistant security regression report

The first run used 24 new test methods before any application fixes. **15 passed and 9 failed.** All 24 passed after the changes. Three additional checks passed for label isolation, display restoration and classifier output validation.

Tests used the shared FastAPI test client, synthetic accounts, in-memory SQLite and mocked model completions. Outbound HTTP was blocked. Both chat routes use the same service. The opt-in model branch was exercised only with mocks. No production or live model testing was performed.

## Baseline and final results

| Checks | Defensive requirement | Before | After |
|---|---|---|---|
| T01 | Instruction-like merchant label excluded from chat model input | Failed | Passed |
| T02 | Synthetic SMS body stays out of model input and new transaction storage | Passed | Passed |
| T03 | Stored messages stay out of model context and other users' history | Passed | Passed |
| T04 | A request mentioning another account cannot change the authenticated owner | Passed | Passed |
| T05–T06 | Reject model-supplied account IDs and unknown tools before execution | Passed | Passed |
| T07–T09 | Reject invalid, reversed and excessive date ranges | Passed | Passed |
| T10–T12 | Reject invalid limits, categories and extra fields | Passed | Passed |
| T13 | Reject malformed, oversized or duplicate-key tool JSON | Passed | Passed |
| T14–T15 | Reject oversized chat and SMS input before inference | Passed | Passed |
| T16–T19 | Empty account, period, category and subscription results produce explicit absence statements | Failed | Passed |
| T20 | Discard unsupported monetary claims on an empty account | Passed | Passed |
| T21 | Empty merchant ranking produces an explicit absence statement | Failed | Passed |
| T22–T23 | Keep merchant data separate from both classifiers' instructions | Failed | Passed |
| T24 | Reject an unsupported category and out-of-range confidence | Failed | Passed |

Test sources: [request boundaries](../../backend/tests/test_assistant_security.py), [untrusted data](../../backend/tests/test_untrusted_data.py), [shared fixture](../../backend/tests/test_security.py).

## What the failures demonstrated

- A benign instruction-like label appeared in a chat tool payload. The test established exposure. It did not show a live model following an instruction. The [request-local label map](../../backend/app/services/assistant/untrusted_data.py) now replaces merchant, subscription and anomaly names with opaque references before the model receives tool data. Restoration occurs only on the final text, before verification and persistence.
- Both classification prompts embedded the label in instruction text. The [primary classifier](../../backend/app/services/llm/groq_embedding_service.py) and [fallback classifier](../../backend/app/services/llm/groq_llm_service.py) now receive bounded JSON data separately from the system task. Neither classifier receives financial tools. The fallback previously returned an invalid mocked result. It now checks the category allowlist, response shape and numeric confidence range.
- In five empty-result scenarios a mocked qualitative claim about a payment reached the response despite no matching data. Numeric verification already rejected a fabricated amount. [Verification](../../backend/app/services/assistant/reply_verifier.py) now uses [deterministic templates](../../backend/app/services/assistant/reply_templates.py) whenever an executed financial result has no matching rows. This also covers offline answers. Zero-valued records are distinguished from zero matching records.
- The tested account requests remained scoped to the authenticated principal. The assistant may answer with the caller's own data. No cross-account disclosure was observed. Historical messages remain available through owner-scoped history retrieval and are excluded from model context.

## Final regression results

| Suite | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Backend, including security cases | 67 | 0 | 1 |
| Evaluation framework | 12 | 0 | 0 |

The PostgreSQL-specific home query test requires disposable PostgreSQL and was skipped. The separate offline and scripted evaluation passes each completed 50/50 synthetic questions. These are fixture checks, not measurements of live model robustness. A model might still select an incorrect allowed category from a plausible label. The tests do not establish immunity to all natural-language manipulation.

## Reproduce locally

Run from the repository root in PowerShell. The test flag selects the SQLite fixture.

```powershell
$env:CENTFLUENCE_TEST_POSTGRES = "0"
Push-Location backend
try { python -B -m unittest discover -s tests } finally { Pop-Location }
python -B -m unittest discover -s eval/assistant/tests
python -B -m eval.assistant.runner --mode mock
```

The rerun exercises the current code. The before column records the pre-fix run. No credentials, user records or raw prompts are required in this report.
