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
