# Centfluence 1.1 rollout

Deploy the backend first. Install requirements.txt and use the existing application database and Google OAuth client. At startup the database role needs permission to create finance_workspaces, finance_budgets and finance_notices. Back up the database before rollout. Set TRANSACTION_STORAGE_TIMEZONE to the verified timezone of historical transaction timestamps for date-filtered assistant queries on legacy accounts.

New accounts start with 183 days of demo transactions. Opening a workspace fills missing sample days. Existing transactions stay in Manual. Changing modes changes the active mode on all devices. Clients refresh on focus and about every 30 seconds. The website offers an optional import of account-specific browser budgets in Manual under Budgets. Imports keep the local copy and start with reminders off.

## Assistant and reminders

Local finance tools answer common questions without a model provider. For Groq conversation set GROQ_ENABLED=true and GROQ_API_KEY as a server secret. Review the data sent to the provider before enabling. Budget answers always use stored amounts.

### Render Free with scheduled SMTP

The GitHub Actions workflow in .github/workflows/budget-emails.yml runs the Python job directly against Neon at minute 17 of each hour. It runs independently of Render. GitHub may delay scheduled runs. Use the main branch and enable Actions in the repository.

In GitHub Settings → Secrets and variables → Actions → Repository secrets add these values. Copy the values without quotes. Never commit .env.mailer.

| Secret | Source |
| --- | --- |
| DATABASE_URL | Same Neon database as Render, using a TLS-enabled PostgreSQL URL |
| SMTP_HOST | Website/.env.mailer SMTP_HOST |
| SMTP_PORT | SMTP_PORT, either 465 for implicit TLS or 587 for STARTTLS |
| SMTP_USER | SMTP_USER |
| SMTP_PASSWORD | SMTP_PASS |
| SMTP_FROM | Optional authorized sender, defaults to SMTP_USER |

Use a dedicated Neon login where possible. The job reads users, transactions, finance_budgets, finance_workspaces and finance_notices. It also inserts and updates workspace and notice records and inserts daily demo transactions, requiring access to the transaction ID sequence. Protect main and review workflow changes before merging. The runner needs no JWT, Google, or AI credentials.

Set BUDGET_EMAIL_ENABLED=false and BUDGET_EMAIL_EXTERNAL=true on Render after configuring the job. The external flag reports mail availability to the clients and suppresses the server worker. It does not check GitHub credentials. Deploy the backend before running the job so the finance tables exist.

Create an opted-in budget, then select Actions → Budget emails → Run workflow on main. This runs a real scan of all eligible accounts. The log reports SMTP acceptances and failures. Check the inbox and spam folder. An immediate repeat should skip the same events. A failure exits nonzero. A failed claim becomes eligible after one hour if the event is still due. A provider may require an app password or restrict connections from hosted runners.

To pause delivery, disable the workflow in GitHub Actions and set BUDGET_EMAIL_EXTERNAL=false on Render. Changing Render settings alone cannot stop the external job.

### Local SMTP alternative

Set BUDGET_EMAIL_EXTERNAL=false. A local checkout can load Website/.env.mailer with SMTP_PASS if SMTP_HOST is absent. Set BUDGET_EMAIL_ENABLED=false when sharing the production database with the scheduled job.

Keep at least one backend process running with ASGI lifespan enabled and outbound SMTP access. A sleeping instance cannot send on schedule. Every 15 minutes the worker checks opted-in budgets in the active mode. Events include creation, highest reached spending threshold, Sunday updates, three days and one day before the deadline, the deadline itself and a final summary. Dates use India time. Delivery attempts are tracked by budget and event. Failed attempts can retry after an hour.

## Clients

Use the same backend and Google account on both platforms. Register the exact web origin and Android signing certificate in the OAuth project. The signed Android build uses https://centfluence-backend.onrender.com. For a fresh website deployment set NEXT_PUBLIC_ANDROID_APK_URL to the hosted HTTPS release before building or stage the signed APK as Website/public/Centfluence-1.1.0.apk. The local APK is ignored by Git.

For a smoke test, switch to Manual, create a 200 INR Education budget and enter a 125.50 INR Education expense. Verify 74.50 remaining on the second device and in the assistant. Opt into reminders with a test account, check the next worker cycle, then switch to Demo to verify separation.
