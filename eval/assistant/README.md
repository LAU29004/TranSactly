# CentFluence assistant evaluation

Run from the repository root with the Python environment used by `backend/`.
No extra packages are needed. Each run must start a fresh interpreter.
Use the existing Groq SDK and only the synthetic data shipped here.

## Offline

```powershell
python -B -m eval.assistant.seed
python -B -m unittest discover -s eval/assistant/tests
python -B -m eval.assistant.runner --mode mock
```

Seeding rewrites the two reproducible JSON fixtures. The runner checks them
against the generator and never loads production records. It creates an
in-memory SQLite database, binds the app session factory before querying,
and uses a persisted fake principal. The application settings are built
with isolated inputs and no dotenv. The assistant and subscription clocks
are fixed to the end of 2026-03-15 in Asia/Kolkata. Elapsed time and
provider cooldowns use real monotonic clocks.

The mock scripts the labelled calls and renders answers from actual tool
outputs. It exercises the shared assistant, validations, financial engine,
subscription queries and response formatting. A perfect simulated score
does not measure Groq accuracy. The runner accepts only mock mode and blocks outbound HTTP. Use
`--limit 5` for a short run, then `--resume` to continue from the latest checkpoint.

## Scoring and output

Each run writes Markdown, JSON and an atomic per-question checkpoint in
`reports/` (ignored by Git). The dated report uses UTC wall time. Latency measures local execution including the simulated replies.

- The reference calculator uses integer paise, manually labelled inclusive
  civil dates, independent fixture classifications and known monthly contracts.
  It does not call the production engine, subscription detector or period resolver.
- Tool accuracy compares the exact multiset of requested tools. Argument checks
  require successful executions, matching categories and merchant limits.
  Date accuracy uses the period actually executed and returned (44 cases).
  Subscription scope is checked separately (four all-history cases).
- Amount accuracy is scored separately for the tool output and answer, with
  one paisa tolerance. Savings requires both tools. Merchant questions store
  the leading amount and the full ordered list; every merchant and amount
  must match. Subscriptions use monthly cost.
- The deterministic parser accepts currency-marked amounts and plain numeric
  replies. Multiple figures need a recognisable total or savings line.
  Ambiguous free text may fail even when a human could interpret it. Inspect
  the failure list before drawing conclusions.
- Two clarification cases require no calls, no financial amount and a request
  for clarification. Four empty cases require zero matching rows and an
  explicit zero or recognised no-data answer. Assistant errors fail all applicable checks. End-to-end requires every applicable check.
- The denominator is completed eligible cases. A limited or interrupted report
  is not a full benchmark.
