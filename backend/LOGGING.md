# CentFluence request logs

The backend writes one JSON Lines event to stdout per completed HTTP request.
The event name is `request_completed`. Use the server-generated `X-Request-ID`
response header to correlate a request with its event. Incoming request IDs are
ignored. The header is exposed to browser clients through CORS.

## Storage and summary

Standard output is the default. For a single local worker, set
`REQUEST_LOG_FILE_ENABLED=true` in the backend process environment and restart.
The backend then also writes `backend/logs/requests.jsonl`. It rotates at
5,000,000 bytes and keeps three backups. The directory is ignored by Git.
Restrict filesystem access to operators. Use a stdout collector for multiple
workers because Python file rotation does not coordinate between processes.

Run from `backend/` using Python 3.11 or newer. The script uses the standard
library, imports only the event vocabulary from the app, and needs no credentials.

```powershell
python scripts/summarize_logs.py logs/requests.jsonl
python scripts/summarize_logs.py logs/requests.jsonl --output logs/summary.md
python scripts/summarize_logs.py logs/requests.jsonl --route /api/v1/chat-insights --last-hours 24
```

For stdout exports, supply a plain JSONL file with one event per line. The
script counts malformed and unrelated lines without printing their contents.
It reads the single file specified. Concatenate rotations without duplicate
records for a longer observation window. A [synthetic report](LOGGING_SAMPLE.md)
shows the output using mocked model completions and an in-memory database.

## Fields and interpretation

- `timestamp` is UTC at completion. `request_id` is a new UUID per request.
  Method, route template and HTTP status describe the API call. Unknown paths
  and unregistered templates become `unmatched`. Register new templates in
  `app/utils/telemetry.py` before using them for breakdowns.
- `mode` is offline, model or none. None means no assistant or model path ran.
  Model calls outside chat, including transaction classification, use the
  same gateway and counters. The logging feature does not enable Groq.
- `latency_ms` contains monotonic durations. Total covers the ASGI call through
  its return. Authentication covers session credential verification and user
  lookup. Assistant includes processing, verification, formatting and history.
  Repeated steps accumulate within a request. Nested measurements overlap.
  The summary uses nearest-rank p50 and p95 among samples present.
- `tools` contains executed tool names, statuses and durations. Rejected calls
  appear in `validation_failures` with a fixed code and stage, without their
  names or arguments. `errors` contains distinct fixed codes per request.
- `llm.steps` records each provider attempt. Token totals include only calls
  with valid SDK counters. Check `missing_usage` and `usage_available` before
  interpreting totals. Offline requests have zero calls and tokens.
- `fallback_used` and `fallback_reason` describe verification corrections and
  empty-result templates. Outcome precedence is error, validation_failed,
  fallback, then success. Success rate is the fraction with outcome success.
  An HTTP 200 can contain a fallback or handled error. HTTP errors and all
  fallback reasons are tallied independently.

## Privacy and limits

The event schema excludes user IDs, raw paths, headers, queries, IPs, prompts,
answers, SMS, tool arguments, merchant names, amounts, credentials, rejected
values and exception details. Only predefined diagnostic codes and operational
metrics are emitted. The app suppresses default Uvicorn access logging and
selected HTTP, model SDK and rate-limiter loggers. Keep reverse-proxy, hosting
and third-party log collection configured separately to avoid raw request data.
Requests rejected upstream never reach this middleware. The summary is intended
for application events, not as a redaction tool for arbitrary external logs.

Run the isolated tests from `backend/` with `python -B -m unittest discover -s tests`
using the default SQLite test fixture. The model is mocked and external HTTP
is blocked in the request tests.
