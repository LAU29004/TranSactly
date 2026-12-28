# CentFluence Milestone 0

## Executive summary

**Partially complete.** Both verified cross-account fallback queries now enforce ownership in SQL. Captured synthetic Groq requests passed isolation checks on mobile and web paths. JWT purpose checks, owner-keyed client state, HTTPS defaults, redaction and resource limits are implemented. Live deployment, browser/device lifecycle, historical cleanup and PostgreSQL integration remain unverified. No retrieval or embedding system was introduced.

## Baseline and proposed changes

Reviewed the 885-line engineering audit against the working tree before source changes. Confirmed unscoped count and recent results in context_builder.py:59 and 238, raw anomaly descriptions, incomplete JWT purpose checks, self-refresh through Axios, shared cache keys, Android cleartext, signing properties, unbounded inputs and conflicting chat mappings. The budget clipboard button was commented out, while the token log was active. Existing tests were the mobile render smoke test and standalone sanitizer harness.

Plan — scope queries before execution, unify token verification, isolate clients, restrict transport and configuration, validate requests, separate dormant metadata and test with synthetic identities and stubbed inference.

### Pre-existing Git status
~~~
 M .gitignore
 M TranSactlyApp/App.tsx
 M TranSactlyApp/src/components/Button.tsx
 M TranSactlyApp/src/components/TransactionCard.tsx
 M TranSactlyApp/src/components/home/AIInsightCard.tsx
 M TranSactlyApp/src/components/home/AIInsightsSection.tsx
 M TranSactlyApp/src/components/home/ChartsSection.tsx
 M TranSactlyApp/src/components/home/ComparisonPeriodSelector.tsx
 M TranSactlyApp/src/components/home/EarningVsSpendingCard.tsx
 M TranSactlyApp/src/components/home/EmptyState.tsx
 M TranSactlyApp/src/components/home/FloatingActionButton.tsx
 M TranSactlyApp/src/components/home/HomeHeader.tsx
 M TranSactlyApp/src/components/home/SecurityStatusCard.tsx
 M TranSactlyApp/src/components/home/SpendingBreakdownCard.tsx
 M TranSactlyApp/src/config/config.ts
 M TranSactlyApp/src/data/mockData.ts
 M TranSactlyApp/src/navigation/AppNavigator.tsx
 M TranSactlyApp/src/screens/ChatScreen.tsx
 M TranSactlyApp/src/screens/FilterScreen.tsx
 M TranSactlyApp/src/screens/HomeScreen.tsx
 M TranSactlyApp/src/screens/LoginScreen.tsx
 M TranSactlyApp/src/screens/ProfileScreen.tsx
 M TranSactlyApp/src/screens/SplashScreen.tsx
 M TranSactlyApp/src/screens/TranSactlyOnboarding.tsx
 M TranSactlyApp/src/services/api/smsApi.ts
 M TranSactlyApp/src/services/readSms.ts
 M TranSactlyApp/src/styles/HomeScreen.styles.ts
 M TranSactlyApp/src/styles/home/AIInsightCard.styles.ts
 M TranSactlyApp/src/styles/home/AIInsightsSection.styles.ts
 M TranSactlyApp/src/styles/home/AIPulseDot.styles.ts
 M TranSactlyApp/src/styles/home/ChartsSection.styles.ts
 M TranSactlyApp/src/styles/home/ComparisonPeriodSelector.styles.ts
 M TranSactlyApp/src/styles/home/EarningVsSpendingCard.styles.ts
 M TranSactlyApp/src/styles/home/FloatingActionButton.styles.ts
 M TranSactlyApp/src/styles/home/SMSSourceBadge.styles.ts
 M TranSactlyApp/src/styles/home/SecurityStatusCard.styles.ts
 M TranSactlyApp/src/styles/home/SpendingBreakdownCard.styles.ts
 M TranSactlyApp/src/theme/index.ts
 M TranSactlyApp/src/theme/theme.ts
 M TranSactlyApp/src/types/Transaction.ts
 M Website/src/app/dashboard/Dashboard.module.css
 M Website/src/app/dashboard/OverviewKPIRow.tsx
 M Website/src/app/dashboard/assistant/AIAssistantWidget.tsx
 M Website/src/app/dashboard/page.tsx
 M Website/src/app/dashboard/tabs/AnalyticsTab.tsx
 M Website/src/app/dashboard/tabs/BudgetsTab.tsx
 M Website/src/app/dashboard/tabs/OverviewTab.tsx
 M Website/src/app/dashboard/tabs/TransactionsTab.tsx
 M Website/src/app/globals.css
 M Website/src/components/Sidebar.tsx
 M backend/app/config/settings.py
 M backend/app/models/transaction.py
 M backend/app/repositories/transaction_repository.py
 M backend/app/routes/sms.py
 M backend/app/schemas/sms_schema.py
 M backend/app/services/chat/intent_detector.py
 M backend/app/services/llm/groq_embedding_service.py
 M backend/app/services/pipeline/transaction_pipeline.py
 M backend/create_tables.py
?? CENTFLUENCE_CODEBASE_ANALYSIS.md
?? EVAL_PLAN.md
?? TranSactlyApp/__tests__/sanitizeSms.test.js
?? TranSactlyApp/src/context/ThemeContext.tsx
?? TranSactlyApp/src/utils/sanitizeSms.ts
?? backend/migrations/
?? eval/
~~~

## Implementation and Git change register

Paths below are relative to B = backend/app, M = TranSactlyApp/src and W = Website/src. The table lists modified files by area and identifies new files explicitly. All existing working-tree edits were retained as the starting point, including changes to settings, classification, SMS import, navigation and dashboard components. Changes were applied in place. No existing files deleted, Git history operations, credential rotation, production data access, migrations, deployment, commits or pushes. The baseline includes files already dirty that this milestone did not edit. Website/scripts/budget-mailer.mjs is ignored by Git and requires separate handling if distributed.

### API and data access

| File and symbol | Previous behavior → change and compatibility |
|---|---|
| B/services/chat/context_builder.py — build_financial_snapshot, build_financial_context | Global row count and recent ten → explicit Transaction.user_id predicate before count and order/limit. Empty category loop referenced unset values and emitted only the final share. Shares now emit inside the loop when expense is nonzero. Empty histories remain empty. |
| B/services/chat/chat_engine.py — generate_chat_response | Legacy anomaly.message → category in the existing description slot. Undefined zero-spend division → zero bar share for that edge case. No transfer or income reclassification. |
| B/services/ai/ai_service.py — ask_ai | Removed unused provider intent request. Existing web keyword and owner-filtered summary branches retained. No history or client-provided owner enters retrieval. |
| B/services/auth/dependencies.py — authenticated_user, get_current_user and B/services/auth/current_user.py — get_current_user_id | Two independent decoders → one configured signature verification, required sub, exp and matching type, expiry and integer subject checks and user lookup. No request owner override. Alternate helper is now a FastAPI dependency. |
| B/routes/auth.py — google_login, refresh_token | Provider error logged without stack. Refresh requires a valid refresh token and live user before issuance. Existing JWT issuer, access and refresh lifetimes, login fields and refresh response unchanged. |
| B/models/ai_chat_session.py, ai_chat_message.py — LegacyBase, AIChatSession, AIChatMessage | Dormant session mappings moved to separate metadata. Import no longer collides with active direct-user model. No legacy DDL authorized or needed. |
| B/repositories/chat_repository.py — create_message, get_messages and B/services/chat/chat_service.py — get_chat_messages | Dormant helpers now require user_id and check session ownership. Internal calling convention changed. No mounted session endpoints. |
| B/config/settings.py — Settings, B/schemas/chat_schema.py — ChatRequest, ai_schema.py — AIChatRequest, sms_schema.py — SMSRequest, SMSItem | Added configurable limits and nonblank content. SMS timestamps require ISO input instead of silent fallback to now at HTTP boundary. Internal repository fallback unchanged. |
| B/schemas/bounds.py (new) — validate_range, B/routes/home.py — get_home, insights.py — get_insights, transactions.py — get_transactions, export_routes.py — export_transactions | Validate dates, order and duration before service execution. Bound page and limit where accepted. No silent clipping. |
| B/routes/analytics.py and dashboard.py — all six handlers | Reordered SlowAPI decorators so FastAPI registers the wrapped function. Existing per-IP rates retained. |
| B/main.py — validation_error, B/middleware/error_handler.py — global_exception_handler, B/db/database.py — engine | Validation errors no longer echo submitted values. Generic 500 payload retained. Log exception class without raw detail or traceback in handler. Suppress SQLAlchemy parameter display. External server/access logging still requires review. |
| B/services/chat/intent_detector.py, chat/groq_chat.py, llm/groq_service.py, llm/groq_llm_service.py, llm/groq_embedding_service.py — provider clients and request handlers | Explicit timeouts and no automatic SDK retries. Generic failure logging. Finance gate fails closed with temporary-unavailability response. No provider change. |
| B/services/intelligence/decision_engine.py — categorize_transaction, B/services/pipeline/transaction_pipeline.py — process_single_transaction, process_transactions | Removed per-owner category/batch logging. Unknown merchants now use extracted intent instead of entire cleaned SMS for classification. **Category quality may change for ambiguous transactions**. Known merchants still supply merchant text. No stored amounts rewritten. |
| B/services/subscriptions/subscriptions_service.py — get_user_subscriptions | Naive renewal timestamps previously failed subtraction from aware UTC clock. Treat naive values as UTC for this calculation. Gap thresholds, amount averaging and annualization unchanged. Confirm historical timestamp convention before release. |

### Clients and transport

| File and symbol | Previous behavior → change and compatibility |
|---|---|
| TranSactlyApp/App.tsx — App, M/navigation/AppNavigator.tsx — AccountTabs, AppNavigator | Global cache and restored shared stack → account subtree mounted after Splash. Login and logout replace/reset routes. Shared navigation snapshots are no longer restored. Styling and screen components retained. |
| M/context/TransactionContext.tsx — TransactionProvider | Global encrypted cache with double parsing and initial empty write → load owner-specific array before mounting children. Persist only explicit updates. Unmount discards RAM state. |
| M/screens/ChatScreen.tsx — ChatScreen | Shared session and pointer keys → per-owner encrypted session key and namespaced active pointer. Removed redundant JSON.parse and old cleanup of unattributed data. |
| M/screens/LoginScreen.tsx and SplashScreen.tsx — sign-in/bootstrap, M/services/auth/authStorage.ts and logout.ts | Clear previous credential before saving new profile and token. Require stored profile identifier at bootstrap. Credential changes advance session generation. Invalidate locally before provider sign-out. |
| M/services/readSms.ts — confirmInbox, parseSMSIntoTransactions, smsPermissions.ts — requestSmsPermission, M/screens/FilterScreen.tsx — range import | Device permission alone allowed automatic upload into a different account. Added native confirmation when inbox association changes and generation checks around asynchronous work. Cancel skips ingestion. Permission text now describes off-device processing. Confirmation does not prove bank-account ownership. |
| M/services/api/client.ts — request interceptor, userApi.ts — fetchMe | Abort account change during token read. Correct dormant profile URL to /api/v1/user/me. |
| M/config/config.ts, TranSactlyApp/android/app/src/main/AndroidManifest.xml and src/debug/AndroidManifest.xml (new under android/app) | Existing HTTPS PROD_API by default. Explicit useLocalApi flag only in debug. Main blocks cleartext. Debug overlay permits Metro and explicit local development. |
| TranSactlyApp/android/gradle.properties | Removed repository signing assignments. Existing android/app/build.gradle release references remain compatible with private Gradle properties. |
| M/utils/index.ts | Fixed two existing TypeScript export errors. Export actual generateAIInsights and source Transaction type from types/Transaction. No caller found for missing old name. |
| W/utils/auth.ts — accountId, invalidate, auth.logout, W/app/dashboard/page.tsx and assistant/page.tsx — logout handlers | Pin active owner per browser document, reject stale requests and reset on cross-tab identity events or restored history. Hard navigation clears mounted state. Browser storage is still script-readable. |
| W/services/Api.client.ts — apiRoot and interceptors, W/app/login/page.tsx — handleGoogleSuccess | Shared validated base URL for login and protected calls. Separate bounded refresh transport, one replay per request, owner and refresh identity checks before replacing access token. Login reloads document. Concurrent requests may each refresh. |
| W/services/budgetService.ts — budgetKey, getTx, W/app/dashboard/tabs/BudgetsTab.tsx | Namespaced plans and invalidate one-minute cache on session end. Removed live token log and dormant copy button. No budget deletion or automatic legacy assignment. |
| Website/scripts/budget-mailer.mjs — apiBase, getAccessToken, fetchTx, send | HTTPS-only API, no credential-bearing redirects. Suppressed recipient, subject and raw exception logs. Explicit list command still displays requested budget details. Script was not executed. |

### Active chat schema and future consolidation

B/db/base_imports.py, backend/create_tables.py, B/routes/chat.py and B/repositories/chat_history_repository.py use B/models/ai_chat.py with user_id directly on ai_chat_messages. GET is scoped by owner and DELETE by message ID plus owner, returning 204 for foreign or absent rows. The alternate session implementation is unmounted and its isolated metadata is not a second production schema. backend/migrations/remove_sms_storage.py concerns transactions only. No schema change is required here.

Before any consolidation, privately inventory actual columns, keys, nulls and orphan counts, back up and rehearse on a disposable copy. Define authoritative ownership for any sessions, quarantine ambiguous rows, validate counts per owner, test rollback and switch readers only after verification. Never register both mappings against live metadata. Current mobile and web write/display behavior remains asymmetric.

## Security findings register

Issue | Severity | Evidence | Remediation | Verification | Status
---|---|---|---|---|---
Cross-account fallback | Critical | context_builder count and recent selection | Filter both before execution | Synthetic prompts, snapshots, empty owner | Resolved in reviewed paths
JWT purpose confusion | High | Dependencies and refresh | Shared verifier and live user | Signed negative cases and exchange | Resolved locally
Shared caches | High | Mobile provider/chat, browser budgets | Owner keys, unmount, invalidation | Provider and browser fixtures | Partially resolved pending device checks
HTTP credentials | High | Android config, web base and mailer | HTTPS release defaults, fail closed | Source and browser tests | Build verification pending
Signing material | High | Previously tracked android/gradle.properties | Remove committed-source assignments from working copy | Static inspection | Owner action required
Excess disclosure | High | Anomaly, provider inputs, logs | Remove old message, reduce context, sanitize errors | Captured prompts and code review | Partial, prompts and merchant text remain sensitive
Unbounded requests | Medium | Schemas, routes and Groq constructors | Limits, dates, timeout and corrected wrappers | Validation and registration tests | Partial, no global admission control
Chat table collision | Medium | Two message classes | Separate legacy registry | Import test | Resolved for registration
Timestamp mismatch | Medium | Subscription renewal subtraction | Explicit UTC handling for naive rows | Synthetic monthly recurrence | Historical timezone unverified

## API compatibility and operations

No mounted paths removed. Login and refresh success shapes, history, transaction list, workbook and dashboard contracts retained. Missing/invalid credentials, wrong token purpose, expired tokens and missing users return 401. Malformed bodies and bounds return 422. Validation detail entries retain loc, type and generic msg while omitting input. 429 remains the rate-limit response. Unknown owner fields in request bodies cannot override verified identity. Existing finance totals, deduplication and transfer conventions otherwise remain unchanged.

Optional Render settings and defaults follow. No new production dependency or service is required.

| Name | Default and effect |
|---|---|
| MAX_CHAT_LENGTH | 4000 characters, both chat bodies require non-whitespace |
| MAX_SMS_BATCH | 100 messages, minimum one, matching current mobile batch ceiling |
| MAX_SMS_LENGTH | 4096 characters per message, ISO date up to 64 characters |
| MAX_PAGE_SIZE / MAX_PAGE | 500 rows and page 100000 maximum, both minimum one. Existing defaults retained. |
| MAX_RANGE_DAYS | 36600 days for paired ISO dates. Reject reversed or mixed timezone-awareness. Single bounds remain valid. |
| AI_TIMEOUT_SECONDS | 20 seconds per SDK operation, zero SDK retries. No whole-batch deadline. |

Render keeps app.main:app from backend. Existing JWT, database, Google and Groq settings remain necessary. In-memory IP limits are process-local, reset on restart and can undercount across workers or group users behind shared proxies. Verify trusted proxy configuration. Synchronous sequential SMS calls can still exceed mobile timeout. Full dashboard and history reads remain unpaged. Vercel requires NEXT_PUBLIC_API_BASE_URL with HTTPS, optionally ending in /api/v1. Explicit HTTP loopback is development-only. Keep NEXT_PUBLIC_GOOGLE_CLIENT_ID. Neon requires no extensions or DDL. No new model runtime, workers or recurring service costs introduced.

### Owner actions and local recovery

1. Treat former Android signing values as potentially disclosed. Review prior Git copies, keystore access and CI artifacts privately. Follow the distribution platform's key recovery procedure if needed. Supply MYAPP_UPLOAD_STORE_FILE, MYAPP_UPLOAD_STORE_PASSWORD, MYAPP_UPLOAD_KEY_ALIAS and MYAPP_UPLOAD_KEY_PASSWORD outside the repository in user Gradle properties or protected CI secrets. No rotation or history rewrite performed.
2. Review potential earlier provider exposure and legacy storage. Check SMS purge, provider retention, access logs, backups and session handling under authorized procedures. Limit access to local downloads, mail previews and chart links. Browser token storage remains vulnerable to same-origin script compromise.
3. Old TRANSACTION_CACHE, smartspend_sessions_v3, smartspend_active_v3, NAVIGATION_STATE and centfluence_budgets keys remain untouched. Never assign them to the next login. Prefer reloading server-backed transactions. For unique local chats/plans, privately back up the original device profile, establish ownership independently, review records with the owner and only then copy verified data into the corresponding key suffixed with a colon and numeric account ID using a controlled migration. Validate counts and preserve originals for rollback. Leave uncertain items quarantined. No automated recovery tool included.
4. Refresh rotation, revocation and reuse detection require server-side session identifiers, token family tracking, atomic replacement and client updates. Deferred. Local logout cannot revoke a copied token. Mobile still has no automatic refresh. Treat any suspected leaked credential as requiring owner review.

## Verification

Only synthetic data was used. No live provider credentials, external API calls, installed packages, database migrations or infrastructure changes were needed. Run each command from the indicated directory with existing dependencies.

| Directory and command | Final result | Coverage |
|---|---|---|
| backend — python -B -m unittest discover -s tests -v | 15 discovered, 14 passed, 0 failed, 1 skipped | New tests/test_security.py. Python 3.11 unittest, TestClient, real authentication dependencies, synthetic Google verifier and intercepted Groq completions. Two distinct owners and an empty third. Isolated SQLAlchemy SQLite engine with fixture-only metadata. |
| Website — node --test tests/session.test.cjs | 3 passed, 0 failed, 0 skipped | New session.test.cjs transpiles real TS modules with fake browser storage, events, Axios and dashboard responses. Budget quarantine, logout, account switching, restoration, transport and refresh denial. |
| TranSactlyApp — node node_modules/jest/bin/jest.js --runInBand --runTestsByPath __tests__/App.test.tsx __tests__/account.test.tsx | 2 passed, 0 failed, 0 skipped | New account.test.tsx remounts real provider with mocked encrypted storage and sign-out. App.test.tsx uses real app/navigation and native I/O stubs. |
| TranSactlyApp — node __tests__/sanitizeSms.test.js | 49 of 49 standalone assertions passed | Existing synthetic redaction cases. Run separately because this is a custom harness, not a Jest suite. |
| Website and TranSactlyApp — node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false | Both passed | Static checks only. |
| Repository root — node --check Website/scripts/budget-mailer.mjs | Passed | Syntax only, no delivery. |

**Combined final suites** — 20 tests discovered, 19 passed, zero failed and one skipped, plus 49 standalone assertions. Earlier development runs are not counted twice. Initial mobile type check failed on the two stale exports listed above. App.test.tsx first stopped on React Navigation ESM and later failed during animated teardown. TranSactlyApp/jest.config.js now transforms navigation dependencies. The existing smoke test gained native mocks, fake timers, explicit unmount and a render assertion. These checks are not an Android release build or an end-to-end device test.

Backend tests use isolated settings before application import, replace the database binding, stub provider boundaries instead of bypassing JWT dependencies and reset the in-process limiter. They cover bidirectional transaction access, owner counts, merchant and aggregate isolation, recent rows, empty history, hostile prompt text, ignored payload owner, outbound evidence, direct spending response, auth exchange, bad signatures, invalid/expired/missing claims, missing users, wrong token purposes, validation, history deletion, model registration, rate decorator registration, filtered import, credit extraction, category/memory, recurring payments and workbook response. Provider assertions inspect inputs, not real model behavior. Workbook testing checks delivery signature only. No confidence or financial accuracy benchmark is claimed.

### PostgreSQL integration blocked locally

Docker CLI was present. The local Docker daemon pipe was unavailable and no local PostgreSQL executables were found. The date_trunc home test is explicitly skipped without opt-in. SQLite results do not establish Neon behavior. For a future run in an isolated development environment with a disposable PostgreSQL server, use a fresh local database only. Example PowerShell from backend with Docker running, an available postgres:16 image and an unused loopback port follows. The following commands were **not executed**. Do not substitute any hosted connection. The ephemeral server uses a random password and the test suite targets only the fixed loopback fixture endpoint. Wait for readiness before running tests.

~~~powershell
$env:POSTGRES_PASSWORD = [guid]::NewGuid().ToString("N")
$env:PGPASSWORD = $env:POSTGRES_PASSWORD
docker run --rm -d --name centfluence-fixture -p 127.0.0.1:55432:5432 -e POSTGRES_USER=fixture -e POSTGRES_DB=centfluence_test -e POSTGRES_PASSWORD postgres:16
docker exec centfluence-fixture pg_isready -U fixture -d centfluence_test
$env:CENTFLUENCE_TEST_POSTGRES = "1"
python -B -m unittest discover -s tests -v
docker stop centfluence-fixture
Remove-Item Env:CENTFLUENCE_TEST_POSTGRES, Env:POSTGRES_PASSWORD, Env:PGPASSWORD
~~~

Use a fresh shell to avoid replacing a pre-existing local configuration. The optional mode creates a random fixture schema, uses translated metadata and removes its own test tables and schema only. The opt-in variant itself has not run here. Keep test and application processes separate.

## Remaining risks and Milestone 1 readiness

**Hold Milestone 1 pending verification.** No known unscoped transaction query remains in the reviewed mounted chat paths. That conclusion applies to current code and synthetic checks. It does not certify earlier deployments or historical data. Prompts can contain personal information voluntarily entered by users. Prompt injection cannot change the fixed SQL owner in the tested paths, but generated claims remain unverified. Merchant names, sanitized text and local records are still sensitive. Client namespaces protect normal account changes, not a compromised device, script injection or deliberate storage manipulation.

Before sign-off, run the PostgreSQL suite, inspect the release manifest/signing configuration, verify login, token expiry and account switching in browser tabs and on Android, confirm late responses cannot repopulate another account's UI, test SMS confirmation, chat restoration, download sharing and dashboard refresh against synthetic staging data. Review legacy exposure and remove obsolete credentials through the owner-controlled process. Automated tests do not cover real OAuth, Android inbox permissions, physical encrypted storage, actual API transport, provider availability, production database policies or hosting limits.

For future retrieval work, resolve timestamp conventions, float precision, transfers/refunds, repeated-payment deduplication, inconsistent period definitions, evidence provenance, active chat ownership and update/deletion semantics. Verify index and query costs on constrained hosting before making design decisions. No RAG architecture, vector storage, embeddings, indexing service or Milestone 1 implementation was added.
