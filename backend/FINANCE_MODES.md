# Centfluence 1.1 rollout

Deploy the backend first. Install requirements.txt and use the existing application database and Google OAuth client. At startup the database role needs permission to create finance_workspaces, finance_budgets and finance_notices. Back up the database before rollout. Set TRANSACTION_STORAGE_TIMEZONE to the verified timezone of historical transaction timestamps for date-filtered assistant queries on legacy accounts.

New accounts start with 183 days of demo transactions. Opening a workspace fills missing sample days. Existing transactions stay in Manual. Changing modes changes the active mode on all devices. Clients refresh on focus and about every 30 seconds. The website offers an optional import of account-specific browser budgets in Manual under Budgets. Imports keep the local copy and start with reminders off.

## Assistant and reminders

Local finance tools answer common questions without a model provider. For Groq conversation set GROQ_ENABLED=true and GROQ_API_KEY as a server secret. Review the data sent to the provider before enabling. Budget answers always use stored amounts.

For hosted email set BUDGET_EMAIL_ENABLED=true, SMTP_HOST, SMTP_PORT (587 for STARTTLS or 465 for implicit TLS), SMTP_USER, SMTP_PASSWORD and optionally SMTP_FROM. Use a verified sender. A local checkout can also load Website/.env.mailer with SMTP_PASS if SMTP_HOST is absent. BUDGET_EMAIL_ENABLED=false disables delivery. Keep credentials out of source control.

Keep at least one backend process running with ASGI lifespan enabled and outbound SMTP access. A sleeping instance cannot send on schedule. Every 15 minutes the worker checks opted-in budgets in the active mode. Events include creation, highest reached spending threshold, Sunday updates, three days and one day before the deadline, the deadline itself and a final summary. Dates use India time. Delivery attempts are tracked by budget and event. Failed attempts can retry after an hour.

## Clients

Use the same backend and Google account on both platforms. Register the exact web origin and Android signing certificate in the OAuth project. The signed Android build uses https://centfluence-backend.onrender.com. For a fresh website deployment set NEXT_PUBLIC_ANDROID_APK_URL to the hosted HTTPS release before building or stage the signed APK as Website/public/Centfluence-1.1.0.apk. The local APK is ignored by Git.

For a smoke test, switch to Manual, create a 200 INR Education budget and enter a 125.50 INR Education expense. Verify 74.50 remaining on the second device and in the assistant. Opt into reminders with a test account, check the next worker cycle, then switch to Demo to verify separation.
