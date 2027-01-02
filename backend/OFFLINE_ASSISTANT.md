# Local financial assistant

Live Groq inference is off by default. Leaving the existing credential in place
does not enable it. Both chat routes and SMS categorisation use local logic.
The mobile and web clients still need the backend, authentication and database.

To keep inference off, leave `GROQ_ENABLED` unset or set it to `false`.
To restore live inference later, configure the backend credential privately,
set `GROQ_ENABLED=true` and restart or redeploy the backend. This can incur
provider charges. To disable again, remove the flag or set it to false and
restart. A missing credential always selects local mode.

The local assistant supports spending, category breakdowns, income, savings,
top merchants, subscriptions and the existing unusual-spending rule. Try
“Show food spending last month” or “Top 3 merchants this year”. Unknown
questions receive guidance instead of generated advice. Unknown merchants
may be labelled Others when local rules and merchant history are insufficient.

Date filters still require a verified `TRANSACTION_STORAGE_TIMEZONE` for
legacy timestamps. Without it, questions with no explicit period use labelled
all-history totals, and explicit date filters return a configuration message.
With it, the default period is month-to-date in Asia/Kolkata. Subscription
detection always uses the available history.

The offline evaluation runner uses scripted completions. Its test suite also
checks the actual local assistant against the synthetic questions with HTTP
and the Groq client blocked. Run from the repository root with
`python -B -m unittest discover -s eval/assistant/tests`.

## Automatic Groq rate-limit fallback

When Groq returns HTTP 429 during a chat turn, the backend discards partial
tool results and answers the same question locally using the current user
and ledger. Both routes keep their usual verification and history handling.
No other provider is called. The application's own request limits still apply.

Each backend worker remembers only a retry deadline. It skips Groq for chat
until the numeric Retry-After interval expires (up to one day, default 60
seconds). The next eligible question then tries Groq again. A restart clears
the timer. Look for GROQ_RATE_LIMIT in fallback telemetry.

## Savings goals

With Groq enabled, both routes send the model scoped category aggregates,
spending totals, income when recorded, dates, normalized goal parameters and
a comparable previous period when available. Coaching excludes raw user
questions, transaction descriptions, merchant names, identifiers and chat
history. Groq selects concrete actions and proposes percentages for reviewable
categories. The server checks the structured response and calculates all figures.
A 429 shares the assistant cooldown. Disabled or unavailable inference and
invalid responses use local guidance. Missing records and impossible targets
can be handled locally without an inference request. Try "Can I save INR 10,000 next month?", "What about
over 3 months?", "Save 20% of my income", or "How do I stop overspending?".

The baseline uses last calendar month's recorded income and spending.
When that month lacks either side, a labelled current-month illustration
is possible if both sides are present. It does not extrapolate daily rates.
No forecasts or estimates of future income are fetched.

A fixed total over 1 to 60 months is divided by the number of months and
rounded up to the next paise. Each monthly spending ceiling is income
minus the monthly goal. The offline example reviews up to 20% of each eligible
category, largest first, stopping at the gap. This is an illustration.
It cannot identify which individual purchases are necessary.

Goals are conversational scenarios. They do not move funds, create a
budget, or schedule reminders. Follow-ups use the last assistant entry
in the authenticated thread and ledger, and re-read transactions.
