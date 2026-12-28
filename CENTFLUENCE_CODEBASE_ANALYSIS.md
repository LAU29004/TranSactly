# CentFluence engineering audit

Working tree • 18 December 2026 • Static review

**First priority — isolate the chat fallback.** The authenticated caller's ID constrains most aggregates, but two queries in backend/app/services/chat/context_builder.py:58–60,238–245 read across accounts. For a finance question routed to generation, another person's transaction details can enter a Groq request. This is a verified code path and a potential disclosure. Actual disclosure in production is UNVERIFIED.

## Contents

1. [Scope and system](#scope-and-system)
2. [Clients](#clients)
3. [Identity and backend](#identity-and-backend)
4. [Import and classification](#import-and-classification)
5. [Persistence](#persistence)
6. [Financial calculations](#financial-calculations)
7. [Chat investigation](#chat-investigation)
8. [Security and priorities](#security-and-priorities)
9. [Operations](#operations)
10. [Evaluation](#evaluation)
11. [Retrieval readiness](#retrieval-readiness)
12. [API inventory](#api-inventory)
13. [Data dictionary](#data-dictionary)
14. [Dependency register](#dependency-register)
15. [Source locator](#source-locator)
16. [Executive summary](#executive-summary)

## Scope and system

VERIFIED denotes direct source or configuration evidence and is the default for cited implementation descriptions. INFERRED covers implications, failure predictions and suggested priorities. UNVERIFIED covers runtime behavior, external systems and missing evidence. NOT IMPLEMENTED means absent from the reviewed application. Recommendations describe possible future work only.

The snapshot includes existing edits and untracked files, including the sanitizer, migration and evaluation materials. Recursive enumeration and static analysis covered 247 code, stylesheet and notebook files plus 19 supporting configuration and documentation files. The locator records the non-Markdown subset. Review depth varied from declaration and dependency scans to statement-level traces of financial paths. CSV materials were inspected structurally only. Excluded secret files, personal data stores, dependency trees, generated builds, binary assets and lockfile contents from detailed review. No execution of application code, migrations, tests or external requests. Version claims concern declarations. Short paths below resolve under B = backend/app, M = TranSactlyApp/src, W = Website/src. Service paths relative to B/services are used in backend discussions.

CentFluence turns Indian banking SMS into an account-linked spending history. The user signs in with Google, permits Android inbox reading and can explore totals, merchants, dates, charts, exports and chat. The browser adds budgets and recurring-payment estimates. The evidence supports an integrated application with significant production gaps. SMS is the verified transaction source. Bank feeds, reconciliation against statements, manual ledger maintenance and an equivalent iOS importer are NOT IMPLEMENTED. The scope of every total is the imported subset.

~~~text
TranSactlyApp/
  index.js → App.tsx → src/navigation/AppNavigator.tsx
  android/app/src/main/  manifest and Java/Kotlin SMS bridge
  ios/                   native React Native host, Podfile and project
  src/
    context/ theme/ styles/ types/   client state and presentation contracts
    components/home/ screens/       charts, cards, navigation targets
    services/api/ services/auth/     HTTP, identity and local storage
    utils/ data/                     sanitizer, local math and sample data
  __tests__/                         rendering and redaction checks
Website/
  src/app/                           Next App Router, public pages and login
    dashboard/assistant/ tabs/       signed-in analysis and chat
    budgets/                         list and detail including [id]
  src/components/ hooks/ services/   layout, fetching, authentication and budgets
  scripts/                           standalone budget mailer
backend/
  app/main.py                        FastAPI composition
  app/config/ core/ middleware/ utils/ settings, limits, headers, errors, logging
  app/db/ models/ schemas/           sessions, relational mapping and HTTP bodies
  app/routes/ repositories/          controllers and selected persistence helpers
  app/services/                       parsing, identity, reporting and inference
  create_tables.py migrations/       explicit DDL and privacy maintenance
Model/model.ipynb                     separate experiment
eval/ EVAL_PLAN.md                    labeling assets and proposed evaluation
~~~

### Overall architecture

~~~mermaid
flowchart LR
  Inbox[Android inbox] --> Bridge[SmsModule] --> RN[React Native]
  RN --> API[FastAPI]
  Web[Next browser client] --> API
  Web --> Local[Browser budgets and credentials]
  RN --> Vault[Encrypted storage]
  RN --> Google
  Web --> Google
  API --> Google
  API --> ORM[SQLAlchemy] --> DB[(Relational database)]
  API --> Groq
  CLI[Budget mailer] --> API
  CLI --> SMTP
~~~

### Component interaction

~~~mermaid
flowchart TD
  Home[Home and Filter] --> Read[readSms and sanitizeSms] --> SMS[smsApi]
  SMS --> Route[analyze_sms] --> Pipe[process_transactions]
  Pipe --> Parser[Cleaner and parsers]
  Pipe --> Decide[decision_engine] --> Memory[merchant_repository]
  Decide --> LLM[Groq classification]
  Pipe --> Save[transaction_repository]
  Memory --> SQL[(SQLAlchemy tables)]
  Save --> SQL
  Home --> Reports[Home and insights direct queries] --> SQL
  Tabs[Web hooks] --> Services[Dashboard and analytics services] --> Repos[Read repositories] --> SQL
  MobileChat[ChatScreen] --> Engine[chat_engine] --> SQL
  Widget[AIAssistantWidget] --> Advisor[ask_ai] --> Services
~~~

## Clients

### Mobile

* TranSactlyApp/index.js and App.tsx compose registration, safe area, theme and transaction providers. M/navigation/AppNavigator.tsx:648–729 defines Home, Filter, Chat and Profile tabs inside a stack and restores serialized navigation via AsyncStorage. Onboarding is listed first with no explicit initial route, so a fresh navigation state may start there. SplashScreen.tsx:159–168 checks onboarding and token presence. TranSactlyOnboarding.tsx:363–371 marks completion. Restored routes and token presence cannot establish server authorization. Verify first launch and restored sessions separately.
* M/screens/LoginScreen.tsx:31–57 requests Google Play services, signs in, exchanges an ID token through services/api/authApi.ts:8–11 and stores the access token and user. services/auth/googleAuth.ts:4–7 sets the web client ID. ProfileScreen.tsx:66–81 reads the local user and logs out. services/api/userApi.ts:9 points at /api/v1/me while the router exposes /api/v1/user/me. Profile's local path can conceal the mismatch.
* M/screens/HomeScreen.tsx:81–174,203–233,349–428 uses transaction context alongside its own server page and insight state. Period changes load /home and /insights. Pull refresh requests page one and insights together. Loading guards and hasMore gate pagination. Permission, retry, empty and loading views are separate. The initial permitted import sets context when empty. Its completion does not directly trigger the page fetch effect, so the first server page can precede import. No continuous receiver, periodic upload or durable reconciliation cursor found.
* M/components/home includes HomeHeader, ComparisonPeriodSelector, EarningVsSpendingCard, SpendingBreakdownCard, ChartsSection, AIInsightsSection, EmptyState and FloatingActionButton. TransactionCard and CalendarPicker support row and range UI. utils/dashboardCalculations.ts:35,60,106,167 offers period filtering, stats, category and earnings helpers. The server queries below establish the reporting data source. An AI label on a card does not establish inference.
* FilterScreen.tsx:1594–1601,1647–1660 imports the selected range then requests /insights and /transactions. The latter is a bounded recent list. Filter writes and opens an XLSX, HomeScreen:178–186 writes to Downloads and invokes sharing. ChatScreen:442–551,892–976 maps replies to text and insight cards, tracks pending messages and handles errors locally.
* services/api/client.ts:7–34 attaches the stored bearer and sets a 60-second timeout. authStorage.ts:5–36 and userStorage.ts:5–23 use EncryptedStorage. Theme and context are client concerns. No mobile refresh interceptor found. An expired access token can leave a restored UI with failed requests.

### Browser

W/app/page.tsx and components provide marketing, showcase, testimonials and navigation. app/login/page.tsx:12–32 and components/GoogleProvider.tsx:13 handle Google login. hooks/useAuthGuard.ts and app/dashboard/page.tsx:925–958 check local state and load dashboard, transactions and analytics via hooks/useServices.ts and useApi.ts (error handling around line 62). services/Api.client.ts:7–21 normalizes the base path. Login constructs its own URL, so including the version prefix in configuration can duplicate it there.

| View under W/app/dashboard | Data and behavior |
|---|---|
| tabs/OverviewTab.tsx:302–347 and OverviewKPIRow.tsx | Dashboard summary, KPI and transaction presentations via services/dashboardService.ts:12–14. Repeated transaction hooks can cause redundant loads. |
| tabs/TransactionsTab.tsx:1346–1368 | Filters downloaded signed rows by search, category, direction and date. Local display and export logic does not constrain the upstream full-list request. |
| tabs/AnalyticsTab.tsx:1659, MerchantIntelligenceWidget.tsx:52, AIClassificationMonitor.tsx:70 | Period analytics, merchant and source breakdowns via services/analyticsService.ts:12–14. |
| SubscriptionsTab.tsx:83 | useSubscriptions exposes loading, error and refetch around /subscriptions. |
| tabs/BudgetsTab.tsx:110,379 and W/app/budgets pages | Browser CRUD via services/budgetService.ts:7–114. A shared localStorage key holds plans. Category totals use downloaded rows, a 60-second promise cache and one retry. A failed list fetch can look like zero spend. There is no mounted budget CRUD API. |
| assistant/page.tsx:15,84 and AIAssistantWidget.tsx:79–129 | Reads optional prompt from URL, restores history then appends question and reply in component state. See chat investigation. |

## Identity and backend

~~~mermaid
sequenceDiagram
  participant C as Client
  participant G as Google
  participant A as FastAPI
  participant D as Database
  C->>G: Sign in
  G-->>C: ID token
  C->>A: POST auth/google
  A->>G: Verify token using Google verifier
  A->>D: Find by Google subject or create user
  A-->>C: Profile and signed token pair
  C->>A: Bearer request
  A->>A: Decode JWT and parse subject
  A->>D: Load User by ID
  alt User found
    A->>A: Pass current_user.id into service
  else Invalid identity
    A-->>C: Reject
  end
  opt Browser receives 401
    C->>A: POST auth/refresh
    A->>A: Decode and require refresh type
    A-->>C: New access token on success
  end
~~~

B/routes/auth.py:43–135 calls auth/google_service.py:7–38 with the configured audience, then B/repositories/user_repository.py:6–44. Registration is implicit. No local passwords or password reset path. auth/jwt_service.py:9–45 issues signed subject/type/expiry claims for 15 minutes and 30 days. B/routes/auth.py:137–181 checks refresh type but does not rotate or revoke. auth/dependencies.py:17–72 verifies signature with configured algorithm and resolves a database user, then closes its session. It omits the access-type check. auth/current_user.py:8–53 is a separate header parser. Web services/Api.client.ts:55–90 retries through the same Axios instance, so refresh failures can themselves enter refresh handling.

B/main.py:80–163 mounts routers, explicit CORS origins with credentials, SlowAPI and exception handlers. middleware/security_headers.py:15–27 sets frame, MIME, referrer, permissions and transport headers. middleware/rate_limiter.py:7 uses remote address. core/rate_limiter.py duplicates the construction. middleware/rate_limit_handler.py:4–9 returns 429. middleware/error_handler.py:17–46 logs exception detail and traceback then returns a generic 500. Pydantic bodies cover selected routes. Arbitrary period strings and loosely typed dates reach service code. No global business validation layer found.

B/db/database.py:9–14 creates a synchronous engine with echo off. db/session.py:9–16 binds SessionLocal with autocommit and autoflush off. Controllers delegate to services but chat, export, home and insights directly compose SQL. Other services use repositories. No queue worker or shared financial result cache found. Synchronous per-item I/O runs inside async analyze_sms. Settings caching is distinct from data caching.

## Import and classification

~~~mermaid
flowchart TD
  P{Android permission} -->|Denied| E[Empty or unavailable UI]
  P -->|Granted| I[Inbox newest first]
  I --> F[Range and grammar filters then first 100]
  F --> R[Redact and validate locally]
  R --> U[Unique text and timestamp]
  U --> H[Authenticated SMS request]
  H --> V[Schema checks and unique text only]
  V --> C[Clean each message]
  C -->|Accepted| X[Amount merchant type and intent]
  X --> K[Rules then memory then conditional Groq]
  K --> Q{Structured match within five minutes}
  Q -->|Yes| O[Reuse row ID]
  Q -->|No| N[Commit structured row with null message]
  O --> A[Parsed response]
  N --> A
  A --> T[Mobile mapping]
  N --> D[Later reporting queries]
~~~

| Stage and evidence | Transformation, failure and trust boundary |
|---|---|
| 1. M/services/smsPermissions.ts:3–28, HomeScreen:203–233 | Android checks and requests READ_SMS. Other systems report unavailable. Denial prevents the initial read. |
| 2. TranSactlyApp/android/app/src/main/java/com/centfluence/MainApplication.kt:19, SmsPackage.java, SmsModule.java:26–50 | Registers bridge. getSMS queries the inbox ordered by date descending and copies body and date into JS. Nonfinancial content crosses the native bridge before filtering. Cursor/permission failures can reach the outer catch. |
| 3. M/services/readSms.ts:12–122 | Local inclusive calendar dates, currency plus digits, action, account reference and grammar all required. Excludes OTP, promotion, ads and failed messages. Substring rules can miss real transactions. No proof of sender authenticity. First 100 after filtering, before sanitization. |
| 4–5. M/utils/sanitizeSms.ts:25–173,178–272 | Normalize, strip OTP/auth patterns, balances, limits, transaction references, account/card fragments, phones and PAN. Reject short, suspicious long-number or remaining OTP/balance patterns and missing amount or direction. Names and unrecognized formats can survive. Null results skipped. |
| 6. M/services/readSms.ts:125–166, services/api/smsApi.ts:9–18 | Converts epoch milliseconds to UTC ISO, deduplicates by cleaned text plus timestamp, posts messages only when nonempty. Invalid date conversion or network error can yield an empty array for the whole operation. |
| 7. B/schemas/sms_schema.py:6–43, routes/sms.py:13–38 | List of nonempty sanitized strings and string dates. Rejects selected OTP, long-number and card patterns. No proof the official client sanitized it. One invalid item can reject the body. Exact text dedup ignores dates, collapsing legitimate repeats. Owner comes from the bearer. |
| 8. pipeline/transaction_pipeline.py:12–48, cleaner/sms_cleaner.py:1–39 | Internal helper accepts alternate message shapes. Strips and drops OTP, cashback, offer, reward, bonus, loan and failure substrings. No equivalent full server redaction. |
| 9. parser/amount_extractor.py:5–34 | Searches currency prefix then suffix, removes commas, converts first match to float. Missing becomes zero. Ambiguous balances and unusual grouping can distort values. |
| 10. parser/merchant_extractor.py:104–158 | Known-name matching, regex capture and cleanup, then candidate filtering against bank terms, else Unknown. Variants can fragment groups or combine unrelated payees. |
| 11. parser/transaction_type.py:1–17, intelligence/intent_engine.py:15–17,94–110 | Credited or received implies credit, everything else debit. Ordered substring intent, including subscription, else generic. Direction is independent of amount sign. |
| 12. intelligence/decision_engine.py:79–140 | Produces category, confidence and source using the cascade below. External inference can fail or mislabel. |
| 13. B/repositories/transaction_repository.py:6–70 | Parse ISO or substitute UTC now. Match owner, merchant, float amount, type and inclusive ±5 minutes. Query then insert has a race and no matching unique constraint. Same-value purchases can merge. |
| 14. pipeline/transaction_pipeline.py:70–119 | One session per item, commit in repository, attach ID, close in finally. A duplicate returns newly computed fields with the previous ID. A later exception can leave earlier writes committed. |
| 15. M/services/readSms.ts:168–179 | Map ID to string or array index, rename transaction_date to date, omit owner, confidence and source. Empty catch masks failures. Reports requery persisted rows independently. |
| 16. B/main.py:113–157 | Transaction editing, correction, deletion and account erasure are NOT IMPLEMENTED as mounted routes. History deletion is separate. |

Synthetic shapes only, illustrating a credit and a hypothetical assigned ID. Merchant normalization and intent are illustrative, not test expectations.

~~~json
{"body":"INR 80 credited to your account XX0000 received from Example Works","date":"1735689600000"}
~~~
~~~json
{"messages":[{"sanitized_sms":"INR 80 credited to your account received from Example Works","date":"2025-01-01T00:00:00.000Z"}]}
~~~
~~~json
{"id":42,"user_id":7,"merchant":"Example Works","intent":"generic","amount":80.0,"type":"credit","category":"Income","source":"credit_rule","confidence":1.0,"transaction_date":"2025-01-01T00:00:00.000Z"}
~~~

### Model and rule inventory

1. intelligence/decision_engine.py:43–107 checks credit → Income (1.0), shared uppercase merchant intelligence (1.0), merchant priors (0.99), keyword match (0.95, writes memory), owner-specific memory excluding Transfer/Others, then a person-name heuristic → Transfer (0.99). The shared dictionaries are static. Learned associations here are stored labels.
2. Lines 115–140 send a known merchant or the cleaned message for Unknown to llm/groq_embedding_service.py:8–41. A module-level Groq client requests llama-3.3-70b-versatile, temperature 0, 15 output tokens, exact category list matching, else Others including on exception. No embedding is produced. The decision assigns 0.95 or 0.30. Known high-confidence non-transfer/non-Other values can be remembered.
3. Known merchant below 0.55 triggers llm/groq_llm_service.py:96–179 classify_merchant, a second Groq JSON classification. At least 0.75 and an eligible label can update memory. The gemini_memory source string is misleading. Confidence values mix constants and model self-report. No calibration or fitted production classifier identified.
4. Model/model.ipynb cells 1, 8–12 (model name near file line 50) experiment with SentenceTransformer all-MiniLM-L6-v2 and cosine similarity on message and merchant text against category contexts, in-memory labels and example parsing. This is independent pretrained feature extraction. No training pipeline, deployed weights from the notebook, indexed user corpus or runtime connection to the chat service found. B/services/categorizer.py:173 is an alternate implementation. The pipeline imports intelligence/decision_engine instead.

## Persistence

~~~mermaid
erDiagram
  USERS ||--o{ TRANSACTIONS : owns
  USERS ||--o{ MERCHANT_MEMORY : learns
  USERS o|--o{ AI_CHAT_MESSAGES : records
  USERS {
    int id PK
    string google_id UK
    string email UK
  }
  TRANSACTIONS {
    int id PK
    int user_id FK
    float amount
    string merchant
    datetime transaction_date
  }
  MERCHANT_MEMORY {
    int id PK
    int user_id FK
    string merchant
  }
  AI_CHAT_MESSAGES {
    int id PK
    int user_id FK
    string role
    string content
  }
~~~

The diagram follows backend/create_tables.py:9–17 and B/db/base_imports.py:1–5. See the data dictionary for every mapped field, index flag and default including alternate declarations.

* users holds Google identity, display name, email and optional picture. Created on first exchange. No profile update or account cascade found. Unique email and Google subject are separate constraints. Concurrent creation or changed identity associations require conflict handling.
* transactions stores an unsigned magnitude by parser convention, direction and string labels without a currency column or enumerated checks. INR is implied by parsing and presentation. No bank account entity, balance ledger or merchant foreign key. transaction_date comes from the client's SMS timestamp. DateTime lacks an explicit timezone flag. Defaults and onupdate in models/transaction.py:71–85 call datetime.now at class definition, so timestamps can repeat across inserts. Avoid using updated_at as a reliable incremental cursor.
* merchant_memory is scoped by user and merchant in repositories/merchant_repository.py:10–78. First matching row wins. Higher confidence updates an existing label, otherwise it is retained. Inserts and updates commit separately from transaction writes. No composite uniqueness or automatic invalidation identified.
* ai_chat_messages is the direct-user mapping in models/ai_chat.py:18 onward. repositories/chat_history_repository.py:6–40 commits each role/content separately and reads all by user ascending ID. routes/chat.py:73–98 enforces owner plus ID and returns 204 even if absent. No TTL or bulk wipe found.
* Alternate models/ai_chat_session.py:17 and ai_chat_message.py:18 define user → session → message, with the same message table name but session_id replacing user_id. repositories/chat_repository.py and chat/chat_service.py:11–71 form a separate create/list path outside the mounted flow. Loading both mappings on the same Base risks a metadata collision. No deployed session table verified. No mapped goals, processing log, budget or vector entity found.
* backend/migrations/remove_sms_storage.py:28–59 alters nullability then clears existing messages in a separate operation. Neither completion nor historical purge is verified. create_all does not reconcile changed columns. Do not infer physical constraints from an ORM snapshot.

## Financial calculations

| Path and functions | Arithmetic and coverage |
|---|---|
| home/home_service.py:9–155,213–321,335–453 get_home_data | Owner-scoped SQL sums Income category and non-Transfer debit expense. Difference gives savings. Groups category amounts and merchant spend, computes shares and top values. Month truncation by type uses a broader transaction population. Recent rows sorted descending with offset, limit and count. |
| analytics/insights_service.py:9–335 get_dashboard_insights | Separate date-bounded income, expense, count, grouped category and merchant queries. Reports savings and rate, top category and up to ten merchants. Deterministic despite the insights name. |
| analytics/transaction_history_service.py:9–82 get_recent_transactions and export/export_service.py:21–83 | User-scoped inclusive bounds. History newest first with limit. Excel includes merchant, category, amount, type and formatted date. Response streams a generated workbook. |
| dashboard/dashboard_service.py:13–201,212–324 | Python sums credits and all debits for summary/KPI. Category chart excludes Transfer and Income. Monthly credits and spending are grouped locally. get_dashboard_transactions:324–353 negates debit amounts and supplies formatted date and ISO dateVal. Mobile rows retain the magnitude. |
| analytics/analytics_service.py:21–282 get_analytics | Credits fund income. Expense omits Transfer. Savings rate is 100 × (income − expense) / income when positive, else zero. Average divides by distinct debit dates including transfer-only days. Category pie skips Income and Transfer. Expense trend skips Transfer. Income/expense series and known-merchant debit grouping use different filters. |
| analytics/analytics_service.py:289–358,361–482 | Merchant intelligence lists rows, category, confidence × 100 and source. Classification groups counts and shares. Trend fields at 456–480 are literals. These measure activity, not predictive accuracy. |
| subscriptions/subscriptions_service.py:22–170 with B/repositories/subscriptions_repository.py:11–31 | Ascending user debits excluding Income/Transfer grouped by merchant. At least three rows and mean gap of 25–35 days. Mean amount estimates monthly cost, next renewal is latest plus 30 days. Status uses days remaining. Sorted by monthly cost with monthly and annual projections. No proof of contractual subscription or stable price. |

**INFERRED reconciliation risks.** With synthetic credits of 100, ordinary debit 30 and Transfer debit 20, dashboard net is 50 while analytics net is 70. Neither establishes a bank balance. All credits become Income, including possible refunds or transfers. No reversal linkage. Float storage, two-decimal display rounding and integer conversion in chat can produce different results. False duplicate collapse suppresses totals and recurrence.

B/repositories/analytics_repository.py:8–65 and dashboard_repository.py:8–26 filter by owner and optional start, with end support in the dashboard helper. Month starts use UTC, six months and one year use 180/365-day offsets. Unrecognized periods can remove the lower bound. No general prior-period comparison engine identified. Month labels use %b in analytics:163–164,196–197 and home:335–339 so years can merge. Date-only inclusive upper bounds mean midnight, while device filtering includes the entire local day. A timezone-naive database result minus aware UTC now in subscriptions:102–110 can raise an exception, potentially breaking web chat too. Actual driver behavior is UNVERIFIED.

## Chat investigation

~~~mermaid
sequenceDiagram
  participant M as Mobile
  participant W as Web
  participant B as Backend
  participant D as SQL
  participant G as Groq
  M->>B: chat-insights with query
  B->>D: Commit user message
  B->>G: Classify intent
  alt Matched branch with result
    B->>D: Owner-scoped intent queries
    B->>D: Save assistant text
    B-->>M: Structured insight
  else Fallback
    B->>D: Snapshot plus unscoped count and recent rows
    B->>G: Finance gate on question
    opt Finance accepted
      B->>G: Context and question
    end
    B-->>M: Answer or refusal on normal return
  end
  W->>B: GET chat-history
  B->>D: Read direct-user messages
  B-->>W: History
  W->>B: ai/chat with message
  B->>G: Detect intent
  B->>D: Year analytics and subscription candidates
  alt Keyword branch
    B-->>W: Template and suggestions
  else Advisor
    B->>G: Summary JSON and question
    B-->>W: Text and suggestions
  end
~~~

### Mobile path

M/services/api/chatApi.ts:4–17 sends only query. B/routes/chat.py:42–57 calls chat/chat_engine.py:43–59 generate_chat_response. It saves the question before invoking chat/intent_detector.py:20–46. The prompt embeds the question and seven descriptions. Groq Llama 3.3 70B Versatile uses temperature zero and a ten-token cap. Only listed labels survive. Invalid output or an exception becomes unknown.

| chat_engine.py lines | Owner-scoped SQL and response |
|---|---|
| 66–176 spending | Group non-transfer debits by category, sort sums, return top category and percentage bars or no spending. |
| 178–272 categories | Similar grouped totals and chart bars, with an empty-data branch. |
| 274–339 subscriptions | Group intent subscription by merchant. This bypasses interval detection. |
| 341–491 savings | Income category less non-transfer debits plus category-specific savings tips. |
| 494–603 anomaly | Loads eligible debits and selects first above three times their mean. No time series model or verified fraud determination. Legacy message can appear in description at 575. |
| 605–668 income | Sums and counts Income category. |
| 670–741 merchant | Highest known merchant by non-transfer debit sum. No merchant result can fall through to generation. |

chat/chat_engine.py:28–40 saves assistant text alone for save_and_return. At 746–759 the fallback returns directly and closes the session. Thus a user question may remain without a stored reply. M/screens/ChatScreen.tsx:148,642–714,786–803,883–976 separately tracks local sessions, previews, active key, messages and deletion. The encrypted session blob and AsyncStorage pointer are independent of the server history. Local deletion does not demonstrate server deletion.

chat/context_builder.py:6–151 builds income, expense, savings, transaction count and leading category/merchant. Lines 152–425 query category totals again, top ten known merchants, ten recent non-transfer rows, largest qualifying debit, savings rate and expense count. It formats all categories, top three, shares, merchant amounts and dated recent merchant/category/amount lines. Several amounts are truncated with int. The recent lines omit IDs and explicit direction. The count at 58–60 and recent selection at 238–245 omit user_id. Lines 263 and 413–422 put those results into the prompt context.

chat/groq_chat.py:7–87 performs a separate finance classification with settings.GROQ_MODEL, temperature zero, five tokens. The gate runs after context construction and outside the answer try block. Unrelated questions receive a finance-only message. Lines 89–190 use llama-3.3-70b-versatile with temperature 0.3 and 400 output tokens. System instructions restrict scope, hidden prompt disclosure and unsupported claims. Context and question share the user message. Generation failure returns retry text. Gate failure can reach global 500 handling.

### Web path

W/services/chatHistoryService.ts:5–11 reads or deletes direct-user history. W/services/aiService.ts:5–13 posts message to B/routes/ai.py:25–37. ai/ai_service.py:14–32 lowercases it and calls llm/groq_llm_service.py:20–90 for JSON intent but does not branch on that result. It always obtains get_analytics for 1year and get_user_subscriptions for the owner. Those helpers materialize transaction lists. Lines 35–141 check phrases in order for top category, saving, merchant and recurring subscriptions. A request for an amount saved can receive a rate.

Lines 143–187 supply only top category, savings rate, average daily spend, top merchants and subscription count to ask_financial_advisor. llm/groq_llm_service.py:12–14,181–250 embeds JSON and question, asks for practical advice under 150 words, and sets finance-only, no-invention and injection-resistance instructions. It has a textual length request without an explicit token cap here. Errors return an unavailable message. No history write in ask_ai. Restoring mobile-origin messages and sending web questions use different backend paths.

### Twelve findings

1. **Architecture.** Intent and keyword routing, deterministic reports and context-injected completion. No model tool execution loop or indexed question-to-document RAG found. The comment at chat_engine:743 misidentifies the actual Groq path.
2. **Source.** SQLAlchemy transaction queries, with summaries calculated before generation as detailed above. Neither answer model receives the whole ledger by design.
3. **Dynamic retrieval.** Limited to selecting fixed mobile queries by intent. Web uses fixed inputs. No arbitrary question-derived date, category or merchant predicates.
4. **Semantic search.** NOT IMPLEMENTED in either runtime path. The notebook compares category texts.
5. **Embeddings.** NOT IMPLEMENTED for chat. The embedding-named module calls chat completions.
6. **Vector database.** No mapped vectors, extension setup or similarity query found. External capability UNVERIFIED.
7. **Exact aggregation.** Fixed sums and counts exist. Float arithmetic, truncated prompts and inconsistent filters preclude guaranteed exact answers. No independent validator checks arithmetic generated in prose.
8. **Historical accuracy.** All-time mobile groups and selected recent rows cannot reliably answer arbitrary historical questions. The web summary has a rolling window and lacks transaction details.
9. **Other users.** Yes, mobile fallback can access other users' rows and transmit them to Groq. Whether they appear in a reply is UNVERIFIED. Web summary repositories shown above constrain by owner.
10. **Missing information.** Some explicit empty templates, zero defaults, finance refusals and insufficient-context instructions. No universal evidence threshold or guaranteed abstention.
11. **Limitations.** No streaming, citation verification, input token budgeting, conversation replay into inference or grounded follow-up resolution found. UI history is display state. Even template replies can first incur a provider request.
12. **Reuse.** Both UI shells, bearer-derived identity, response cards, owner-filtered report helpers and intent labels are candidates. Context construction, history semantics and numerical contracts require review first.

## Security and priorities

Evidence in this table is static. Severity and impact are INFERRED. Remediations are proposals. No exploit attempts or account access occurred.

| Priority | Evidence and impact | Recommended response |
|---|---|---|
| Critical | chat/context_builder.py:58–60,238–245,413–422 and chat/groq_chat.py:147–161. Global count and recent financial details can enter another user's model request. | Contain this generation path first. Require an owner predicate before ordering, limiting or aggregating. Test with two synthetic owners and inspect captured model payloads. Review potential historical exposure under authorized incident procedures. |
| High | M/config/config.ts:5 selects HTTP. AndroidManifest.xml:12 allows cleartext. services/api/client.ts:19–34 attaches bearer credentials. Network exposure includes sanitized messages, tokens and responses. | Require TLS for financial traffic and isolate any local development exceptions. Verify packaged variants. |
| High | auth/dependencies.py:30–42 does not enforce access type. Refresh tokens have a 30-day lifetime and no observed revocation state. | Validate required claims and type, distinguish token purposes, rotate and revoke refresh sessions. |
| High | TranSactlyApp/android/gradle.properties:46–49 contains release signing property assignments referenced by android/app/build.gradle:96–102. Validity and keystore exposure UNVERIFIED. | Review repository history privately, replace exposed credentials as appropriate and move signing inputs to managed secrets. |
| High | W/app/login/page.tsx:28–32 stores both tokens and profile in script-readable storage. dashboard/tabs/BudgetsTab.tsx:552,573 contains token console and clipboard operations. | Remove token display/logging and copying. Review session storage, script controls and mailer authorization independently. |
| High | M/services/auth/logout.ts:6–14 clears token and profile only. ChatScreen:148,704 and W/services/budgetService.ts:7,47–56 use shared keys or cache. W/utils/auth.ts:3–8 removes identity fields. Shared devices can retain prior financial data. | Partition state by authenticated owner, clear in-memory and persisted data at switch, and test logout/login across users. |
| High | M/utils/sanitizeSms.ts:178–272, B/schemas/sms_schema.py:16–39, decision_engine:115–118. Regex coverage differs. Unknown merchant can send cleaned text to Groq. Chat sends queries and selected details. | Minimize fields before transmission, enforce independent server validation and review provider retention, consent and processing terms. Exclude free text from future financial evidence unless explicitly justified. |
| High | transaction_repository:55 writes null, but migration status is unknown and chat_engine:575 references old message data. No account or transaction deletion API. Chat, local exports and merchant labels can survive indefinitely. | Verify historical purge privately, define retention, erasure and dependent-data cleanup with audit evidence. |
| Medium | B/routes/sms.py:15–33 and schemas/sms_schema.py:42–43 allow unbounded lists. Text and query limits are sparse. SlowAPI IP limits do not cap per-item calls. B/routes/analytics.py:23–25 and dashboard.py:23–25 place limiter outside route decoration. | Bound sizes, dates, page lengths and model spend per owner. Test actual 429 handling and decorator registration across workers. |
| Medium | groq_chat:147–161, groq_llm_service:185–235 mix questions and financial strings. Untrusted merchants can influence instructions or output. | Separate data from instructions, constrain claims to verified results and validate citations and numbers. Never delegate authorization to the model. |
| Medium | middleware/error_handler:28–33 logs raw exceptions and traceback. pipeline:62–64,114–116 logs identity and category/count. auth.py:66 logs provider failures. | Redact exceptions, minimize identifiers, bound log retention and restrict log access. |
| Medium | HomeScreen:183, FilterScreen:1599, Website/scripts/budget-mailer.mjs:93–100,139,149–173. Downloads, email chart URLs, dry previews and console summaries can disclose financial data. | Prefer controlled export storage and explicit sharing. Review chart requests, mail recipients, spreadsheet text safety and preview cleanup. |
| Low | B/routes/health.py:9–38 exposes environment and model labels and reports loaded without a provider probe. | Separate minimal liveness and protected readiness checks. |
| Informational | B/repositories/transaction_repository.py:37–45 and routes/chat.py:85–88 use ORM expressions. Maintenance DDL is fixed SQL. | No user-interpolated SQL identified in inspected request paths. Preserve bound predicates. Database grants, row policies, backup security and encryption at rest remain UNVERIFIED. |

### Engineering order

1. Contain cross-account exposure and address transport, signing and session risks. Resolve duplicate message schemas before extending persistence.
2. Define authoritative amount precision, transfer/refund handling, timezone, coverage and deduplication. Add ownership and numerical regression tests before treating answers as financial evidence.
3. Reduce full-history loads, redundant aggregates and per-message sessions. Evaluate indexes on owner and transaction time using actual plans. Add bounded paging and provider budgets. No throughput or capacity was measured.
4. Consolidate duplicate reporting, auth parsers, limiter definitions and classification logic. M/data/mockData.ts and W/services/budgetMock.ts have no matching import found. Separate legacy scaffolding from mounted paths. No formal deprecation schedule verified.

## Operations

~~~mermaid
flowchart LR
  Android[Android Gradle package] --> API[ASGI app.main app]
  Host[Next build and server] --> Browser[Browser]
  Browser --> API
  Script[Standalone Node mailer] --> API
  Script --> Mail[SMTP]
  API --> DB[(DATABASE_URL engine)]
  API --> Identity[Google verification]
  API --> Inference[Groq chat API]
~~~

This diagram represents configured executable boundaries. README.md:589–598 names Vercel, Render and Neon. Hosting, auto-deploy, active release, regions and runtime secrets are UNVERIFIED. No reviewed Dockerfile, orchestration definition, CI workflow or deployed scheduler establishes those claims.

* backend/runtime.txt declares Python 3.11.7. requirements.txt declares FastAPI 0.136.1, SQLAlchemy 2.0.49, Pydantic 2.13.4, Groq 1.4.0 and Uvicorn 0.47.0 among others. From backend the inferred ASGI invocation is **uvicorn app.main:app**. README:521 uses main:app despite the nested module. No automatic migration inferred. PostgreSQL is strongly indicated by psycopg2, date_trunc and migration dialect. Host and extension privileges remain unknown.
* Website/package.json uses Next 14.2.3, React ^18, Axios and Recharts. npm run dev, npm run build and npm start are declared. W/app/dashboard/tabs/TransactionsTab.tsx includes client export logic. The mobile package uses React Native 0.85.3, React 19.2.3, TypeScript, Metro and native project tooling. npm start, npm run android and npm run ios are declared. Android build.gradle:3–8 sets minimum SDK 24, compile/target 36 and Kotlin 2.1.20. iOS Podfile and centfluence/AppDelegate.swift establish scaffolding only.
* Website/scripts/budget-mailer.mjs:8–27,39–100,148–259 reads separate file state and budgets, obtains API credentials, fetches rows, computes category usage, constructs email and chart links and supports list/check/finalize/test/reset commands. No automatic browser-local budget synchronization verified. dotenv and nodemailer imports warrant checking against the manifest. No mail was sent.
* Monitoring evidence consists of logging, health routes and classification-source UI. A sentry-sdk dependency alone does not prove instrumentation. Capacity depends on synchronous SQL connections, memory for full histories and exports, and provider latency/quotas. No production GPU requirement demonstrated. Notebook resource requirements are separate.

### Configuration names and purposes

| Source | Names only and role |
|---|---|
| B/config/settings.py:9–38 | APP_NAME, API_VERSION, ENVIRONMENT identify the app. MODEL_NAME labels health. GROQ_MODEL chooses the finance gate model. GROQ_API_KEY authenticates Groq. DATABASE_URL binds SQLAlchemy. JWT_SECRET and JWT_ALGORITHM sign and verify. GOOGLE_CLIENT_ID sets audience. CONFIDENCE_THRESHOLD, RATE_LIMIT and ALLOWED_ORIGINS are declared, while cited decisions, decorators and CORS use code-level settings. BaseSettings reads environment configuration and caches settings. |
| W/services/Api.client.ts:7, app/login/page.tsx:22, components/GoogleProvider.tsx:13 | NEXT_PUBLIC_API_BASE_URL and NEXT_PUBLIC_GOOGLE_CLIENT_ID are browser API routing and OAuth audience configuration. README:573 uses a different URL name. |
| Website/scripts/budget-mailer.mjs:8–14 | API_BASE_URL for requests, BUDGET_AUTH_TOKEN and BUDGET_REFRESH_TOKEN for identity, MAIL_TO for recipient, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS for delivery and CURRENCY for presentation. |
| M/config/config.ts:1–5 and Android build configuration | API_BASE_URL, DEV_API, PROD_API and GOOGLE_WEB_CLIENT_ID are source constants. MYAPP_UPLOAD_STORE_FILE, MYAPP_UPLOAD_KEY_ALIAS, MYAPP_UPLOAD_STORE_PASSWORD and MYAPP_UPLOAD_KEY_PASSWORD are Gradle properties. |

README:563–566 lists refresh configuration and Gemini. The JWT lifetime is literal. Groq handles the traced runtime calls. No active Gemini request verified. EVAL_PLAN.md:49,74,151–165 describes embeddings, a route reference and experiments that do not establish a deployed retrieval implementation.

## Evaluation

* TranSactlyApp/__tests__/App.test.tsx:9 is a render smoke test. package.json defines npm test via Jest and npm run lint. __tests__/sanitizeSms.test.js:18–32,53–173 uses a custom assertion harness, absolute local paths and the website TypeScript installation to transpile the sanitizer. Cases exercise redaction, OTP rejection, missing transaction signals and preservation of payment facts. It is not a portable Jest suite. Website has npm run lint. Mailer test mode is an operational command.
* eval/labeling_guide.md, eval/merchant_labels.csv and eval/data/test_set_template.csv provide evaluation materials. The CSVs have 111 and 301 physical lines respectively including any header. Counts do not prove valid labels, genuine transactions or independent train/test splits. EVAL_PLAN.md describes future experiments. No verified reproducible accuracy report, model benchmark or historical pass result found.
* NOT IMPLEMENTED in reviewed test sources — backend API/database integration suite, native inbox end-to-end checks, authorization regression tests, retrieval evaluation, financial reconciliation fixtures and performance benchmarks. No tests were run.
* Future acceptance examples (INFERRED priorities) include two synthetic users with alternating recent rows, a provider stub recording every outbound field, repeated same-price purchases on distinct dates, midnight offsets, refunds, invalid timestamps, expired sessions and a deleted row. Compare exact minor-unit totals and evidence IDs against independent fixtures. Track unauthorized rows and unsupported claims separately from retrieval recall, latency and cost.

## Retrieval readiness

The required evidence boundary is the authenticated owner's transactions and deterministic derivations exclusively. User prompts, conversation messages, merchant priors, provider knowledge, browser budgets and notebook examples are not independent evidence of that person's finances. Predicted labels need provenance. These are assessment points, not a selected architecture.

| Capability | Readiness | Evidence and remaining question |
|---|---|---|
| Transaction identifiers and owner association | Already implemented | models/transaction.py:22–31 and pipeline:70–91 provide owner and persisted ID. |
| Transaction document generation | Requires new implementation | No document builder or versioned projection from the ORM row. |
| Sanitized representations | Requires modification | M/utils/sanitizeSms.ts:178 and transaction_repository:53–64 reduce raw content. Free-text merchant and legacy data still need an allowlist. |
| Embedding generation | Requires new implementation | groq_embedding_service:24 requests completion. Notebook similarity is experimental. |
| Vector storage | Requires new implementation | Data dictionary contains no vector columns or index lifecycle. |
| PostgreSQL pgvector | Cannot be verified | SQL dialect is plausible. Extension availability, permissions and resource limits are unknown. |
| Metadata filtering | Existing components can be reused | dashboard_repository:8–26 supports owner and dates. Category, type and merchant predicates appear in chat_engine. |
| User-scoped retrieval assurance | Blocked | context_builder:58–60,238–245 violates exclusivity. Isolate and prove every path before reuse. |
| Structured SQL retrieval | Existing components can be reused | transaction_history_service:9–82 and analytics_repository:8–65. Limits and date semantics need normalization. |
| Semantic retrieval | Requires new implementation | No question-to-transaction similarity search. |
| Hybrid retrieval | Requires new implementation | No combined ranking or reconciliation across candidate sources. |
| Query classification | Requires modification | intent_detector:20–46 provides labels but lacks structured filter slots. |
| Date-range extraction | Requires new implementation | UI supplies dates. No free-text date interpreter in either chat flow. |
| Financial aggregation tools | Requires modification | home_service, insights_service and get_analytics provide sums but disagree on population and rounding. No callable model tools. |
| Transaction citations | Requires new implementation | History has IDs but context_builder:417–422 discards them. |
| Conversation memory | Requires modification | chat_history_repository:24–40 is owner-filtered. No coherent replay or grounding of follow-ups. |
| Incremental indexing | Requires new implementation | save_transaction:66–70 is a write boundary. No change stream, retry ledger or backfill mechanism found. |
| Update synchronization | Requires new implementation | No edit route. models/transaction.py:81–85 cannot establish dependable versioning. |
| Deletion synchronization | Requires new implementation | No transaction deletion route or dependent index erasure. |
| Retrieval evaluation | Requires new implementation | EVAL_PLAN is a plan. No question-to-row relevance judgments verified. |
| Numerical accuracy evaluation | Requires new implementation | Existing redaction fixtures do not compare service answers with ledger totals. |
| Hallucination prevention | Requires modification | groq_chat:133–161 requests abstention without evidence validation. |
| Prompt injection resistance | Requires modification | groq_llm_service:213–235 has instructions but no enforceable claim checks. |
| Data isolation beyond queries | Blocked | Shared local state and unscoped context require independent remediation and verification. |
| Resource-efficient deployment | Cannot be verified | Remote Groq and SQL are present. History sizes, provider quotas, hosting memory and latency targets are unavailable. |



## API inventory

VERIFIED in backend/app/main.py:80–172. Bearer uses services/auth/dependencies.py:20–72. Dates are optional ISO strings except typed export datetimes. Shapes list success keys. Most handlers return dictionaries without response validation. IP limits per minute are declarations only.

HTTP | Endpoint | Purpose and handler | Auth | Request | Response | File under backend/app | Limit
---|---|---|---|---|---|---|---
GET | / | root status | public | — | {message} | main.py:166 | —
POST | /api/v1/ai/chat | ai_chat | Bearer | payload: AIChatRequest | {text, insightType, suggestions} | routes/ai.py:25 | 20
GET | /api/v1/analytics | analytics | Bearer | period: str='month' | {kpi:{avgDailySpend, topCategory, savingsRate}, categoryPie, monthlyTrend, incomeExpense, topMerchants} | routes/analytics.py:24 | 120
GET | /api/v1/analytics/merchants | merchant_intelligence | Bearer | period: str='month' | {merchants} | routes/analytics.py:38 | 120
GET | /api/v1/analytics/ai-classification | ai_classification | Bearer | period: str='month' | {transactionsProcessed:{count, trend:{direction, value}}, sources} | routes/analytics.py:52 | 120
POST | /api/v1/auth/google | google_login | public | payload: GoogleAuthRequest | {access_token, refresh_token, user_id, name, email, is_new_user} | routes/auth.py:43 | 10
POST | /api/v1/auth/refresh | refresh_token | public | payload: RefreshTokenRequest | {access_token} | routes/auth.py:137 | 30
POST | /api/v1/chat-insights | chat_insights | Bearer | payload: ChatRequest | {text,insightType, optional summary/bars/merchants/savings/savingsTip/anomaly/income/suggestions} | routes/chat.py:42 | 20
GET | /api/v1/chat-history | chat_history | Bearer | — | {messages:[{id, role, content, created_at}]} | routes/chat.py:60 | 60
DELETE | /api/v1/chat-history/{message_id} | delete_specific_chat_message | Bearer | message_id: int | 204 empty | routes/chat.py:73 | 30
GET | /api/v1/dashboard | dashboard | Bearer | period: str='month' | {period, data:{summaryCards, months, donut, insights}} | routes/dashboard.py:24 | 120
GET | /api/v1/dashboard/kpi | overview_kpi | Bearer | period: str='month' | {kpis} | routes/dashboard.py:36 | 120
GET | /api/v1/dashboard/transactions | dashboard_transactions | Bearer | — | [{id, icon, name, category, date, dateVal, amount, type}] | routes/dashboard.py:48 | 120
GET | /api/v1/export-transactions | export_transactions | Bearer | start_date: datetime?, end_date: datetime? | XLSX stream | routes/export_routes.py:27 | 10
GET | /api/v1/health | health_check | public | — | {status, app, environment} | routes/health.py:9 | —
GET | /api/v1/model-health | model_health | public | — | {model, status} | routes/health.py:26 | —
GET | /api/v1/home | get_home | Bearer | start_date: str?, end_date: str?, page: int=1, limit: int=10 | {totalIncome, totalExpenses, totalSavings, topCategory, topMerchant, categoryBreakdown, monthlyTrend, recentTransactions:[{id, merchant, amount, category, type, date}], pagination:{page, limit, total, hasMore}} | routes/home.py:22 | 30
GET | /api/v1/insights | get_insights | Bearer | start_date: str?, end_date: str? | {totalIncome, totalExpenses, totalSavings, savingsRate, transactionCount, topCategory, categoryBreakdown, topMerchants} | routes/insights.py:22 | 60
POST | /api/v1/analyze-sms | analyze_sms | Bearer | data: SMSRequest | {success,message,data:[Parsed]} | routes/sms.py:13 | 10
GET | /api/v1/subscriptions | subscriptions | Bearer | — | {subscriptions, monthlyTotal, yearlyTotal} | routes/subscriptions.py:22 | 120
GET | /api/v1/transactions | get_transactions | Bearer | limit: int=20, start_date: str?, end_date: str? | {transactions:[{id, merchant, amount, category, type, date}]} | routes/transactions.py:21 | 120
GET | /api/v1/user/me | me | Bearer | — | {id, name, email, picture} | routes/user.py:22 | 120

Body contracts under schemas/ follow Pydantic annotations. Parsed appears in the import section. TransactionResponse requires message and does not describe the SMS result. FastAPI defaults imply /docs, /redoc, /openapi.json and /docs/oauth2-redirect (INFERRED). No goals router mounted.

- ai_schema.py:4 **AIChatRequest** message: str
- ai_schema.py:8 **AIChatResponse** text: str, insightType: str, suggestions: list[str] = []
- auth_schema.py:4 **GoogleAuthRequest** id_token: str
- auth_schema.py:11 **AuthResponse** access_token: str, refresh_token: str, user_id: int, name: str, email: str, is_new_user: bool
- auth_schema.py:19 **RefreshTokenRequest** refresh_token: str
- base_response.py:6 **SuccessResponse** success: bool = True, message: str, data: Any
- base_response.py:17 **ErrorResponse** success: bool = False, error: str
- chat_schema.py:4 **ChatRequest** query: str
- sms_schema.py:6 **SMSItem** sanitized_sms: str, date: str
- sms_schema.py:42 **SMSRequest** messages: List[SMSItem]
- transaction_schema.py:4 **TransactionResponse** message: str, merchant: str, intent: str, amount: float, type: str, category: str, confidence: float, source: str

## Data dictionary

VERIFIED models/ declarations. Mapped nonoptional fields imply required values unless overridden. Unannotated non-key fields without explicit nullability generally allow nulls. Foreign keys inherit integer type here. Physical schema UNVERIFIED.

### AIChatMessage in ai_chat.py

~~~python
20 __tablename__ = 'ai_chat_messages'
22 id = mapped_column(Integer, primary_key=True)
27 user_id = mapped_column(Integer, ForeignKey('users.id'), index=True)
33 role = mapped_column(String)
37 content = mapped_column(Text)
41 created_at = mapped_column(DateTime, default=datetime.now(timezone.utc))
~~~

### AIChatMessage in ai_chat_message.py

~~~python
19 __tablename__ = 'ai_chat_messages'
21 id = mapped_column(Integer, primary_key=True)
26 session_id = mapped_column(Integer, ForeignKey('ai_chat_sessions.id'), index=True)
34 role = mapped_column(String)
38 content = mapped_column(Text)
42 created_at = mapped_column(DateTime, default=datetime.now(timezone.utc))
~~~

### AIChatSession in ai_chat_session.py

~~~python
18 __tablename__ = 'ai_chat_sessions'
20 id = mapped_column(Integer, primary_key=True)
25 user_id = mapped_column(Integer, ForeignKey('users.id'), index=True)
31 title = mapped_column(String, default='New Chat')
36 created_at = mapped_column(DateTime, default=datetime.now(timezone.utc))
~~~

### MerchantMemory in merchant_memory.py

~~~python
18 __tablename__ = 'merchant_memory'
20 id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
26 user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True)
31 merchant: Mapped[str] = mapped_column(String)
35 category: Mapped[str] = mapped_column(String)
39 confidence: Mapped[float] = mapped_column(Float)
~~~

### Transaction in transaction.py

~~~python
20 __tablename__ = 'transactions'
22 id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
28 user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True)
35 message: Mapped[Optional[str]] = mapped_column(String, nullable=True, default=None)
41 merchant: Mapped[str] = mapped_column(String, index=True)
46 intent: Mapped[str] = mapped_column(String)
50 amount: Mapped[float] = mapped_column(Float)
54 type: Mapped[str] = mapped_column(String)
58 category: Mapped[str] = mapped_column(String, index=True)
63 confidence: Mapped[float] = mapped_column(Float)
67 source: Mapped[str] = mapped_column(String)
71 transaction_date: Mapped[datetime] = mapped_column(DateTime, default=datetime.now(timezone.utc))
76 created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now(timezone.utc))
81 updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now(timezone.utc), onupdate=datetime.now(timezone.utc))
~~~

### User in user.py

~~~python
12 __tablename__ = 'users'
14 id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
20 email: Mapped[str] = mapped_column(String, unique=True, index=True)
26 name: Mapped[str] = mapped_column(String)
30 google_id: Mapped[str] = mapped_column(String, unique=True, index=True)
36 picture: Mapped[str] = mapped_column(String, nullable=True)
~~~

## Dependency register

Declared versions only. Backend includes transitive packages. Client manifests list direct packages and tooling. Presence does not establish runtime use.

**TranSactlyApp/package.json dependencies**

@react-native-async-storage/async-storage ^1.24.0, @react-native-google-signin/google-signin ^16.1.2, @react-native/new-app-screen 0.85.3, @react-navigation/bottom-tabs ^7.16.0, @react-navigation/native ^7.2.4, @react-navigation/native-stack ^7.16.0, axios ^1.16.1, buffer ^6.0.3, react 19.2.3, react-native 0.85.3, react-native-calendars ^1.1314.0, react-native-chart-kit ^6.12.2, react-native-config ^1.6.1, react-native-encrypted-storage ^4.0.3, react-native-file-viewer ^2.1.5, react-native-fs ^2.20.0, react-native-gifted-charts ^1.4.77, react-native-linear-gradient ^2.8.3, react-native-safe-area-context ^5.7.0, react-native-screens ^4.25.0, react-native-share ^12.3.1, react-native-svg ^15.15.5, react-native-uuid ^2.0.4, react-native-vector-icons ^10.3.0

**TranSactlyApp/package.json devDependencies**

@babel/core ^7.25.2, @babel/preset-env ^7.25.3, @babel/runtime ^7.25.0, @react-native-community/cli 20.1.0, @react-native-community/cli-platform-android 20.1.0, @react-native-community/cli-platform-ios 20.1.0, @react-native/babel-preset 0.85.3, @react-native/eslint-config 0.85.3, @react-native/jest-preset 0.85.3, @react-native/metro-config 0.85.3, @react-native/typescript-config 0.85.3, @types/jest ^29.5.13, @types/react ^19.2.0, @types/react-native-vector-icons ^6.4.18, @types/react-test-renderer ^19.1.0, eslint ^8.19.0, jest ^29.6.3, prettier 2.8.8, react-test-renderer 19.2.3, typescript ^5.8.3

**TranSactlyApp/package.json engines**

node >= 22.11.0

**Website/package.json dependencies**

@react-oauth/google ^0.13.5, axios ^1.18.0, file-saver ^2.0.5, jspdf ^4.2.1, jspdf-autotable ^5.0.8, next 14.2.3, react ^18, react-dom ^18, react-qr-code ^2.2.0, recharts ^3.10.1, xlsx ^0.18.5

**Website/package.json devDependencies**

@types/file-saver ^2.0.7, @types/node ^20, @types/react ^18, @types/react-dom ^18, autoprefixer ^10.0.1, dotenv ^18.0.7, nodemailer ^10.1.0, postcss ^8, tailwindcss ^3.4.1, typescript ^5

**backend/requirements.txt**

alembic==1.18.4, annotated-doc==0.0.4, annotated-types==0.7.0, anyio==4.13.0, certifi==2026.4.22, cffi==2.0.0, charset-normalizer==3.4.7, click==8.4.0, colorama==0.4.6, cryptography==48.0.0, Deprecated==1.3.1, distro==1.9.0, dnspython==2.8.0, ecdsa==0.19.2, email-validator==2.3.0, et_xmlfile==2.0.0, fastapi==0.136.1, fastapi-cli==0.0.24, fastapi-cloud-cli==0.17.1, fastar==0.11.0, filelock==3.29.0, fsspec==2026.4.0, google-ai-generativelanguage==0.6.15, google-api-core>=2.30.3, google-api-python-client==2.196.0, google-auth==2.53.0, google-auth-httplib2==0.4.0, google-genai==2.6.0, googleapis-common-protos==1.75.0, greenlet==3.5.1, groq==1.4.0, grpcio==1.80.0, grpcio-status>=1.71.2, h11==0.16.0, hf-xet==1.5.0, httpcore==1.0.9, httplib2==0.31.2, httptools==0.7.1, httpx==0.28.1, huggingface_hub==1.16.1, idna==3.15, Jinja2==3.1.6, joblib==1.5.3, limits==5.8.0, Mako==1.3.12, markdown-it-py==4.2.0, MarkupSafe==3.0.3, mdurl==0.1.2, mpmath==1.3.0, networkx==3.6.1, numpy==2.4.6, openpyxl==3.1.5, packaging==26.2, passlib==1.7.4, proto-plus==1.28.0, protobuf==5.29.6, psycopg2-binary==2.9.12, pyasn1==0.6.3, pyasn1_modules==0.4.2, pycparser==3.0, pydantic==2.13.4, pydantic-extra-types==2.11.1, pydantic-settings==2.14.1, pydantic_core==2.46.4, Pygments==2.20.0, pyparsing==3.3.2, python-dotenv==1.2.2, python-jose==3.5.0, python-multipart==0.0.28, PyYAML==6.0.3, regex==2026.5.9, requests==2.34.2, rich==15.0.0, rich-toolkit==0.19.9, rignore==0.7.6, rsa==4.9.1, sentry-sdk==2.60.0, shellingham==1.5.4, six==1.17.0, slowapi==0.1.9, sniffio==1.3.1, SQLAlchemy==2.0.49, starlette==1.0.0, sympy==1.14.0, tenacity==9.1.4, threadpoolctl==3.6.0, tqdm==4.67.3, typer==0.25.1, typing-inspection==0.4.2, typing_extensions==4.15.0, uritemplate==4.2.0, urllib3==2.7.0, uvicorn==0.47.0, watchfiles==1.1.1, websockets==16.0, wrapt==2.2.0

## Source locator

Static review register by path with declaration lines. Includes supporting styles, scaffolding and alternate implementations. Inclusion alone does not indicate reachability.

Path | Lines | Definitions or component anchors
---|---:|---
| Model/model.ipynb | 802 | — |
| TranSactlyApp/.eslintrc.js | 4 | — |
| TranSactlyApp/.prettierrc.js | 5 | — |
| TranSactlyApp/App.tsx | 35 | AppContent:8, App:23 |
| TranSactlyApp/Gemfile | 17 | — |
| TranSactlyApp/__tests__/App.test.tsx | 13 | — |
| TranSactlyApp/__tests__/sanitizeSms.test.js | 178 | ts:18, fs:19, tsCode:22, jsCode:23, mod:24, fn:25, assert:32 |
| TranSactlyApp/android/app/build.gradle | 136 | — |
| TranSactlyApp/android/app/src/main/AndroidManifest.xml | 27 | — |
| TranSactlyApp/android/app/src/main/java/com/centfluence/MainActivity.kt | 22 | MainActivity:8 |
| TranSactlyApp/android/app/src/main/java/com/centfluence/MainApplication.kt | 28 | MainApplication:10 |
| TranSactlyApp/android/app/src/main/java/com/centfluence/SmsModule.java | 64 | SmsModule:14 |
| TranSactlyApp/android/app/src/main/java/com/centfluence/SmsPackage.java | 30 | SmsPackage:12 |
| TranSactlyApp/android/build.gradle | 21 | — |
| TranSactlyApp/android/gradle.properties | 49 | — |
| TranSactlyApp/android/gradle/wrapper/gradle-wrapper.properties | 7 | — |
| TranSactlyApp/android/settings.gradle | 6 | — |
| TranSactlyApp/babel.config.js | 3 | — |
| TranSactlyApp/index.js | 9 | — |
| TranSactlyApp/ios/Podfile | 34 | — |
| TranSactlyApp/ios/centfluence/AppDelegate.swift | 48 | AppDelegate:7, ReactNativeDelegate:36 |
| TranSactlyApp/ios/centfluence/Info.plist | 59 | — |
| TranSactlyApp/jest.config.js | 3 | — |
| TranSactlyApp/metro.config.js | 11 | config:9 |
| TranSactlyApp/package.json | 63 | — |
| TranSactlyApp/react-native-config.d.ts | 8 | — |
| TranSactlyApp/src/components/Button.tsx | 108 | Props:11, Button:20, styles:63 |
| TranSactlyApp/src/components/CalendarPicker.tsx | 262 | Props:11, CalendarPicker:25, styles:135 |
| TranSactlyApp/src/components/SectionHeader.tsx | 50 | Props:5, SectionHeader:12, styles:26 |
| TranSactlyApp/src/components/TransactionCard.tsx | 172 | CategoryMeta:8, formatAmount:41, sameDay:44, formatDay:46, formatTime:56, Props:63, TransactionCard:67, s:120 |
| TranSactlyApp/src/components/home/AIInsightCard.tsx | 296 | AIInsightCardProps:20, AIInsightCard:37, s:175 |
| TranSactlyApp/src/components/home/AIInsightsSection.tsx | 115 | AIInsightsSectionProps:20, AIInsightsSection:26 |
| TranSactlyApp/src/components/home/AIPulseDot.tsx | 31 | AIPulseDot:6 |
| TranSactlyApp/src/components/home/ChartsSection.tsx | 71 | ChartsSectionProps:12, ChartsSection:21 |
| TranSactlyApp/src/components/home/ComparisonPeriodSelector.tsx | 86 | ComparisonPeriodSelectorProps:7, ComparisonPeriodSelector:18 |
| TranSactlyApp/src/components/home/EarningVsSpendingCard.tsx | 572 | formatK:47, EarningVsSpendingCardProps:55, EarningVsSpendingCard:60, s:326 |
| TranSactlyApp/src/components/home/EmptyState.tsx | 141 | EmptyStateProps:8, EmptyState:15, styles:90 |
| TranSactlyApp/src/components/home/FloatingActionButton.tsx | 64 | FloatingActionButtonProps:7, FloatingActionButton:11 |
| TranSactlyApp/src/components/home/HomeHeader.tsx | 365 | clamp:17, formatCompactINR:21, getGreeting:34, formatFullDate:41, HomeHeaderProps:49, HomeHeader:59, s:263 |
| TranSactlyApp/src/components/home/MiniSparkBar.tsx | 33 | MiniSparkBarProps:6, MiniSparkBar:11 |
| TranSactlyApp/src/components/home/SMSSourceBadge.tsx | 18 | SMSSourceBadge:7 |
| TranSactlyApp/src/components/home/SecurityStatusCard.tsx | 89 | SecurityStatusCard:8 |
| TranSactlyApp/src/components/home/SpendingBreakdownCard.tsx | 432 | getIcon:37, formatCurrency:40, SpendingBreakdownCardProps:48, SpendingBreakdownCard:53, s:228 |
| TranSactlyApp/src/components/home/index.ts | 13 | — |
| TranSactlyApp/src/config/config.ts | 5 | — |
| TranSactlyApp/src/context/ThemeContext.tsx | 90 | ThemeMode:13, ThemeContextValue:15, ThemeContext:25, ThemeProvider:33, useTheme:90 |
| TranSactlyApp/src/context/TransactionContext.tsx | 56 | ContextType:7, TransactionContext:12, TransactionProvider:14, useTransactions:52 |
| TranSactlyApp/src/data/mockData.ts | 31 | mockTransactions:3 |
| TranSactlyApp/src/navigation/AppNavigator.tsx | 765 | RootTabParamList:20, Tab:27, Stack:28, TabItemProps:41, AnimatedTabItem:47, tab:309, HomeIcon:354, FilterIcon:407, ChatIcon:437, ProfileIcon:572 |
| TranSactlyApp/src/screens/ChatScreen.tsx | 1875 | setRuntimeChatTheme:38, suggestionIcons:82, MessageRole:94, InsightType:95, Message:105, MerchantChip:113, MiniBar:119, AnomalyAlert:125, MessageMeta:130, ChatSession:137 |
| TranSactlyApp/src/screens/FilterScreen.tsx | 2264 | setRuntimeFilterTheme:46, QuickRange:84, today:87, oneMonthAgo:88, fmt:94, fmtDisplay:95, ScanModule:103, InsightData:178, handleVisitWebsite:206, calendarTheme:215 |
| TranSactlyApp/src/screens/HomeScreen.tsx | 489 | formatINR:48, getDateRange:59, HomeScreen:78, styles:475 |
| TranSactlyApp/src/screens/LoginScreen.tsx | 328 | RootStackParamList:23, LoginScreen:27, styles:139 |
| TranSactlyApp/src/screens/ProfileScreen.tsx | 546 | MenuCardProps:22, MenuCard:32, ProfileScreen:57, s:269 |
| TranSactlyApp/src/screens/SplashScreen.tsx | 289 | PulseRingProps:32, PulseRing:37, LoadingDots:88, SplashScreen:132, styles:215 |
| TranSactlyApp/src/screens/TranSactlyOnboarding.tsx | 668 | SlideData:50, HeroWelcome:70, HeroAI:142, HeroSecurity:202, slides:280, Dots:328, TranSactlyOnboarding:347, heroStyles:450, s:590 |
| TranSactlyApp/src/services/api/authApi.ts | 16 | loginWithGoogle:3 |
| TranSactlyApp/src/services/api/chatApi.ts | 18 | fetchAIInsight:3 |
| TranSactlyApp/src/services/api/client.ts | 34 | apiClient:7 |
| TranSactlyApp/src/services/api/exportApi.ts | 24 | downloadExcel:3 |
| TranSactlyApp/src/services/api/homeApi.ts | 35 | fetchHomeData:3 |
| TranSactlyApp/src/services/api/insightsApi.ts | 65 | fetchInsights:3, fetchTransactions:31 |
| TranSactlyApp/src/services/api/smsApi.ts | 19 | SanitizedSMSPayload:3, analyzeSMS:8 |
| TranSactlyApp/src/services/api/userApi.ts | 13 | fetchMe:5 |
| TranSactlyApp/src/services/auth/authStorage.ts | 43 | saveToken:5, getToken:20, clearToken:33 |
| TranSactlyApp/src/services/auth/googleAuth.ts | 10 | — |
| TranSactlyApp/src/services/auth/logout.ts | 14 | logout:6 |
| TranSactlyApp/src/services/auth/userStorage.ts | 26 | saveUser:5, getUser:12, clearUser:22 |
| TranSactlyApp/src/services/readSms.ts | 180 | fetchSMSMessages:8, getBankingSMS:12, parseSMSIntoTransactions:125 |
| TranSactlyApp/src/services/secureStorage.ts | 35 | secureSet:3, secureGet:14, secureRemove:28 |
| TranSactlyApp/src/services/smsPermissions.ts | 34 | PermState:3, requestSmsPermission:5, checkSmsPermission:24 |
| TranSactlyApp/src/styles/HomeScreen.styles.ts | 27 | styles:4 |
| TranSactlyApp/src/styles/home/AIInsightCard.styles.ts | 69 | styles:7 |
| TranSactlyApp/src/styles/home/AIInsightsSection.styles.ts | 32 | styles:4 |
| TranSactlyApp/src/styles/home/AIPulseDot.styles.ts | 13 | styles:4 |
| TranSactlyApp/src/styles/home/ChartsSection.styles.ts | 27 | styles:4 |
| TranSactlyApp/src/styles/home/ComparisonPeriodSelector.styles.ts | 37 | styles:4 |
| TranSactlyApp/src/styles/home/EarningVsSpendingCard.styles.ts | 58 | styles:4 |
| TranSactlyApp/src/styles/home/FloatingActionButton.styles.ts | 30 | styles:4 |
| TranSactlyApp/src/styles/home/HomeHeader.styles.ts | 165 | styles:4 |
| TranSactlyApp/src/styles/home/MiniSparkBar.styles.ts | 13 | styles:3 |
| TranSactlyApp/src/styles/home/SMSSourceBadge.styles.ts | 27 | styles:4 |
| TranSactlyApp/src/styles/home/SecurityStatusCard.styles.ts | 77 | styles:4 |
| TranSactlyApp/src/styles/home/SpendingBreakdownCard.styles.ts | 167 | styles:4 |
| TranSactlyApp/src/theme/index.ts | 343 | ThemeColors:17, DarkColors:93, LightColors:185, Colors:277, Space:279, Radius:293, Font:307, Shadow:334 |
| TranSactlyApp/src/theme/theme.ts | 29 | Spacing:5, BorderRadius:14, Typography:22 |
| TranSactlyApp/src/types/Home.ts | 22 | HomeData:2 |
| TranSactlyApp/src/types/Transaction.ts | 21 | Transaction:1, FilterState:11 |
| TranSactlyApp/src/utils/dashboardCalculations.ts | 225 | DashboardStats:4, SpendingCategory:12, EarningData:20, filterTransactionsByPeriod:35, calculateDashboardStats:60, generateSpendingCategories:106, generateEarningData:167 |
| TranSactlyApp/src/utils/index.ts | 12 | — |
| TranSactlyApp/src/utils/insights.ts | 221 | ComparisonPeriod:4, InsightObject:10, generateAIInsights:30 |
| TranSactlyApp/src/utils/sanitizeSms.ts | 273 | SanitizationResult:16, normalizeSpacing:25, removeOtpAndAuthTokens:37, removeAccountAndCardNumbers:62, removeTransactionReferences:106, removeBalancesAndLimits:130, removePersonalIdentifiers:154, sanitizeSms:178, validateSanitizedSms:217 |
| TranSactlyApp/tsconfig.json | 8 | — |
| Website/next-env.d.ts | 5 | — |
| Website/next.config.js | 3 | nextConfig:2 |
| Website/package.json | 41 | — |
| Website/postcss.config.js | 6 | — |
| Website/scripts/budget-mailer.mjs | 259 | __dirname:7, args:21, readJson:27, writeJson:28, money:29, esc:30, startOf:31, endOf:32, apiBase:34, getAccessToken:39 |
| Website/src/app/budgets/[id]/page.tsx | 51 | Pie2:7, BudgetDetail:23 |
| Website/src/app/budgets/page.tsx | 73 | BudgetsPage:9 |
| Website/src/app/contact/page.tsx | 57 | ContactPage:5 |
| Website/src/app/cta/page.tsx | 80 | — |
| Website/src/app/dashboard/AIClassificationMonitor.tsx | 153 | TrendIndicator:16, MetricRow:31, AIClassificationMonitor:68 |
| Website/src/app/dashboard/Dashboard.module.css | 223 | — |
| Website/src/app/dashboard/MerchantIntelligenceWidget.tsx | 180 | SourceBadge:16, ConfidenceBar:31, MerchantIntelligenceWidget:48 |
| Website/src/app/dashboard/OverviewKPIRow.tsx | 92 | OverviewKPIRowProps:15, OverviewKPIRow:19 |
| Website/src/app/dashboard/SubscriptionsTab.tsx | 186 | StatusBadge:16, SubscriptionCard:34, SubscriptionsTab:82 |
| Website/src/app/dashboard/assistant/AIAssistantTrigger.tsx | 60 | Props:4, AIAssistantTrigger:8 |
| Website/src/app/dashboard/assistant/AIAssistantWidget.tsx | 470 | ChatMessage:7, HistoryMessage:13, formatTime:20, AIAssistantWidgetProps:31, AIAssistantWidget:36 |
| Website/src/app/dashboard/assistant/page.tsx | 101 | AssistantContent:12, AIAssistantPage:95 |
| Website/src/app/dashboard/layout.tsx | 15 | DashboardLayout:6 |
| Website/src/app/dashboard/page.tsx | 1272 | fmtMoney:49, PeriodChips:54, INSIGHT_ACcent:151, ConfidenceBadge:177, AIInsightCard:211, modalLabelStyle:280, modalInputStyle:289, GoalCard:302, GoalFormModal:560, LoggedOut:844 |
| Website/src/app/dashboard/tabs/AnalyticsTab.tsx | 1774 | INSIGHT_ACcent:80, CategoryPieChart:108, MonthlyTrendLineChart:366, IncomeExpenseBarChart:510, TopMerchantsBarChart:679, ConfidenceBadge:756, AIInsightCard:790, AIInsightsPanel:857, AIClassificationMonitor:893, MerchantIntelligenceTable:1121 |
| Website/src/app/dashboard/tabs/BudgetsTab.tsx | 673 | fmt:20, labelStyle:23, inputStyle:32, primaryBtn:45, ghostBtn:57, barColor:69, BudgetFormModal:74, PieCard:314, BudgetDetail:355, BudgetsTab:526 |
| Website/src/app/dashboard/tabs/OverviewTab.tsx | 1014 | PeriodChips:39, INSIGHT_ACcent:136, ConfidenceBadge:162, AIInsightCard:196, AIInsightsPanel:263, OverviewTabProps:301, SuggestedQuestionsCard:308, OverviewTab:341 |
| Website/src/app/dashboard/tabs/TransactionsTab.tsx | 1743 | TxType:14, FilterState:17, TransactionsTabProps:25, fmtDate:30, sameDay:33, calNavStyle:43, YearSelector:58, MonthYearPicker:126, Calendar:250, CalendarPicker:564 |
| Website/src/app/features/feat.module.css | 162 | — |
| Website/src/app/features/page.tsx | 211 | features:4, Feature:120, FeatureCard:130, Features:178 |
| Website/src/app/globals.css | 147 | — |
| Website/src/app/layout.tsx | 33 | metadata:7, RootLayout:19 |
| Website/src/app/login/login.module.css | 610 | — |
| Website/src/app/login/page.tsx | 232 | LoginPage:10 |
| Website/src/app/not-found.tsx | 83 | NotFound:4 |
| Website/src/app/page.tsx | 23 | Home:11 |
| Website/src/app/testimonials/page.tsx | 104 | testimonials:4, Testimonials:39 |
| Website/src/app/testimonials/test.module.css | 205 | — |
| Website/src/components/AppShowcase.tsx | 276 | DashboardMockup:8, StatsMockup:71, tabs:162, useReveal:182, AppShowcase:204 |
| Website/src/components/CTA.tsx | 140 | — |
| Website/src/components/Features.tsx | 153 | features:5, Feature:66, FeatureCard:76, Features:124 |
| Website/src/components/Footer.tsx | 154 | links:4, Footer:24 |
| Website/src/components/GoogleProvider.tsx | 19 | GoogleProvider:5 |
| Website/src/components/Hero.tsx | 243 | Hero:9 |
| Website/src/components/LayoutWrapper.tsx | 23 | LayoutWrapper:9 |
| Website/src/components/LoadingState.tsx | 166 | LoadingStateProps:6, LoadingState:12, SkeletonRow:43, ErrorStateProps:70, ErrorState:76, LoadingDots:144 |
| Website/src/components/Navbar.tsx | 139 | navLinks:8, Navbar:15 |
| Website/src/components/Sidebar.tsx | 389 | Tab:4, SidebarProps:13, Sidebar:119 |
| Website/src/components/StatsBar.tsx | 32 | stats:1, StatsBar:10 |
| Website/src/components/Testimonials.tsx | 107 | testimonials:4, Testimonials:39 |
| Website/src/components/Workflow.tsx | 103 | faqs:5, Workflow:32 |
| Website/src/components/styles/AppShowcase.module.css | 287 | — |
| Website/src/components/styles/CTA.module.css | 307 | — |
| Website/src/components/styles/FAQ.module.css | 249 | — |
| Website/src/components/styles/Features.module.css | 174 | — |
| Website/src/components/styles/Footer.module.css | 228 | — |
| Website/src/components/styles/Hero.module.css | 346 | — |
| Website/src/components/styles/Navbar.module.css | 146 | — |
| Website/src/components/styles/Testimonials.module.css | 174 | — |
| Website/src/declarations.d.ts | 4 | — |
| Website/src/hooks/useApi.ts | 93 | UseApiState:7, UseApiReturn:13, useApi:30, useAIChat:79 |
| Website/src/hooks/useAuthGuard.ts | 19 | useAuthGuard:6 |
| Website/src/hooks/useScrollAnimation.ts | 26 | useScrollAnimation:4 |
| Website/src/hooks/useServices.ts | 82 | useDashboard:15, useOverviewKPI:22, useTransactions:31, useAnalytics:37, useMerchantIntelligence:45, useAIClassification:57, useSubscriptions:70 |
| Website/src/hooks/useUser.ts | 11 | useUser:6 |
| Website/src/services/Api.client.ts | 98 | getBaseURL:6, api:21 |
| Website/src/services/aiService.ts | 14 | aiService:5 |
| Website/src/services/analyticsService.ts | 135 | analyticsService:19 |
| Website/src/services/budgetMock.ts | 57 | spentMock:24, mock:28 |
| Website/src/services/budgetService.ts | 116 | read:11, write:14, startOf:17, endOf:18, spentByCategory:20, statusOf:33, colorFor:41, distinctCategories:44, getTx:49, budgetService:61 |
| Website/src/services/chatHistoryService.ts | 13 | chatHistoryService:3 |
| Website/src/services/dashboardService.ts | 92 | dashboardService:19 |
| Website/src/services/subscriptionService.ts | 81 | subscriptionService:15, goalsService:30 |
| Website/src/services/userService.ts | 15 | userService:5, useAIChat:11 |
| Website/src/types/Api.types.ts | 277 | SubType:3, Period:4, TxType:5, SummaryCard:9, MonthBar:17, DonutSegment:23, InsightType:29, AIInsight:31, DashboardPeriodData:38, DashboardResponse:47 |
| Website/src/utils/auth.ts | 16 | auth:1 |
| Website/tailwind.config.js | 52 | — |
| Website/tsconfig.json | 22 | — |
| backend/app/__init__.py | 0 | — |
| backend/app/config/settings.py | 41 | Settings:8, get_settings:37 |
| backend/app/core/rate_limiter.py | 6 | — |
| backend/app/db/base.py | 8 | Base:5 |
| backend/app/db/base_imports.py | 5 | — |
| backend/app/db/database.py | 14 | — |
| backend/app/db/session.py | 16 | — |
| backend/app/main.py | 172 | root:167 |
| backend/app/middleware/error_handler.py | 46 | global_exception_handler:17 |
| backend/app/middleware/rate_limit_handler.py | 15 | custom_rate_limit_handler:4 |
| backend/app/middleware/rate_limiter.py | 9 | — |
| backend/app/middleware/security_headers.py | 31 | SecurityHeadersMiddleware:3 |
| backend/app/models/ai_chat.py | 44 | AIChatMessage:18 |
| backend/app/models/ai_chat_message.py | 45 | AIChatMessage:18 |
| backend/app/models/ai_chat_session.py | 39 | AIChatSession:17 |
| backend/app/models/merchant_memory.py | 41 | MerchantMemory:16 |
| backend/app/models/processing_log.py | 0 | — |
| backend/app/models/transaction.py | 85 | Transaction:19 |
| backend/app/models/user.py | 39 | User:10 |
| backend/app/repositories/analytics_repository.py | 65 | get_transactions:8, get_merchant_intelligence:38 |
| backend/app/repositories/chat_history_repository.py | 40 | create_chat_message:6, get_chat_history:24 |
| backend/app/repositories/chat_repository.py | 80 | create_session:10, create_message:27, get_sessions:45, get_messages:64 |
| backend/app/repositories/dashboard_repository.py | 31 | get_transactions_for_user:8 |
| backend/app/repositories/goals_repository.py | 0 | — |
| backend/app/repositories/merchant_repository.py | 79 | get_merchant_category:10, save_merchant_memory:33 |
| backend/app/repositories/subscriptions_repository.py | 32 | get_transactions_for_subscription_detection:11 |
| backend/app/repositories/transaction_repository.py | 70 | parse_tx_date:6, save_transaction:17 |
| backend/app/repositories/user_repository.py | 69 | get_user_by_google_id:6, get_user_by_email:19, get_user_by_id:30, create_user:44 |
| backend/app/routes/__init__.py | 0 | — |
| backend/app/routes/ai.py | 37 | ai_chat:27 |
| backend/app/routes/analytics.py | 63 | analytics:25, merchant_intelligence:39, ai_classification:53 |
| backend/app/routes/auth.py | 182 | google_login:48, refresh_token:139 |
| backend/app/routes/chat.py | 99 | get_db:34, chat_insights:44, chat_history:62, delete_specific_chat_message:75 |
| backend/app/routes/dashboard.py | 55 | dashboard:25, overview_kpi:37, dashboard_transactions:49 |
| backend/app/routes/export_routes.py | 41 | export_transactions:29 |
| backend/app/routes/goals.py | 0 | — |
| backend/app/routes/health.py | 38 | health_check:13, model_health:30 |
| backend/app/routes/home.py | 39 | get_home:24 |
| backend/app/routes/insights.py | 42 | get_insights:24 |
| backend/app/routes/sms.py | 38 | analyze_sms:15 |
| backend/app/routes/subscriptions.py | 32 | subscriptions:24 |
| backend/app/routes/transactions.py | 45 | get_transactions:23 |
| backend/app/routes/user.py | 33 | me:24 |
| backend/app/schemas/__init__.py | 0 | — |
| backend/app/schemas/ai_schema.py | 11 | AIChatRequest:4, AIChatResponse:8 |
| backend/app/schemas/auth_schema.py | 20 | GoogleAuthRequest:4, AuthResponse:11, RefreshTokenRequest:19 |
| backend/app/schemas/base_response.py | 23 | SuccessResponse:6, ErrorResponse:17 |
| backend/app/schemas/chat_schema.py | 7 | ChatRequest:4 |
| backend/app/schemas/insight_schema.py | 0 | — |
| backend/app/schemas/sms_schema.py | 43 | SMSItem:6, SMSRequest:42 |
| backend/app/schemas/transaction_schema.py | 22 | TransactionResponse:4 |
| backend/app/services/__init__.py | 0 | — |
| backend/app/services/ai/ai_service.py | 188 | ask_ai:14 |
| backend/app/services/analytics/analytics_service.py | 488 | get_analytics:21, get_merchant_intelligence_data:289, get_ai_classification_data:361 |
| backend/app/services/analytics/classification_monitor_service.py | 0 | — |
| backend/app/services/analytics/insights_service.py | 373 | get_dashboard_insights:9 |
| backend/app/services/analytics/merchant_intelligence_service.py | 0 | — |
| backend/app/services/analytics/transaction_history_service.py | 91 | get_recent_transactions:7 |
| backend/app/services/auth/current_user.py | 54 | get_current_user_id:8 |
| backend/app/services/auth/dependencies.py | 72 | get_current_user:20 |
| backend/app/services/auth/google_service.py | 38 | verify_google_token:7 |
| backend/app/services/auth/jwt_service.py | 45 | create_access_token:9, create_refresh_token:28 |
| backend/app/services/categorizer.py | 218 | is_person_name:116, classify_by_keywords:154, categorize_transaction:173 |
| backend/app/services/chat/chat_engine.py | 760 | save_and_return:28, generate_chat_response:43 |
| backend/app/services/chat/chat_history_service.py | 47 | get_user_chat_history:10 |
| backend/app/services/chat/chat_service.py | 83 | create_chat_session:11, get_chat_sessions:32, get_chat_messages:59 |
| backend/app/services/chat/context_builder.py | 426 | build_financial_snapshot:6, build_financial_context:152 |
| backend/app/services/chat/groq_chat.py | 198 | is_finance_query:7, answer_financial_question:68 |
| backend/app/services/chat/intent_detector.py | 46 | detect_financial_intent:20 |
| backend/app/services/cleaner/sms_cleaner.py | 39 | clean_message:25 |
| backend/app/services/dashboard/dashboard_service.py | 354 | get_dashboard_overview:13, get_overview_kpis:212, get_dashboard_transactions:324 |
| backend/app/services/export/export_service.py | 94 | export_transactions_excel:19 |
| backend/app/services/goals/goals_service.py | 0 | — |
| backend/app/services/home/home_service.py | 459 | get_home_data:9 |
| backend/app/services/insights/insights_engine.py | 17 | generate_insights:2 |
| backend/app/services/intelligence/decision_engine.py | 140 | classify_by_keyword:43, is_person_name:62, categorize_transaction:79 |
| backend/app/services/intelligence/intent_engine.py | 110 | detect_intent:94 |
| backend/app/services/intelligence/memory_engine.py | 29 | — |
| backend/app/services/intelligence/merchant_intelligence.py | 24 | — |
| backend/app/services/intelligence/merchant_priors.py | 55 | — |
| backend/app/services/llm/groq_embedding_service.py | 41 | classify_text_via_groq:10 |
| backend/app/services/llm/groq_llm_service.py | 249 | detect_financial_intent:20, classify_merchant:96, ask_financial_advisor:181 |
| backend/app/services/llm/groq_service.py | 9 | — |
| backend/app/services/parser/amount_extractor.py | 34 | extract_amount:13 |
| backend/app/services/parser/merchant_extractor.py | 158 | clean_merchant:104, extract_merchant:126 |
| backend/app/services/parser/transaction_type.py | 17 | detect_transaction_type:1 |
| backend/app/services/pipeline/transaction_pipeline.py | 119 | process_single_transaction:12, process_transactions:99 |
| backend/app/services/subscriptions/subscriptions_service.py | 173 | get_user_subscriptions:22 |
| backend/app/services/user/user_service.py | 38 | get_me:8 |
| backend/app/utils/constants.py | 2 | — |
| backend/app/utils/logger.py | 23 | setup_logger:4 |
| backend/app/utils/regex_patterns.py | 1 | — |
| backend/create_tables.py | 18 | — |
| backend/migrations/remove_sms_storage.py | 82 | run_migration:28 |
| backend/requirements.txt | 96 | — |
| backend/runtime.txt | 1 | — |

## Executive summary

CentFluence is an Android SMS importer and financial reporting application with a React Native client, Next.js dashboard and FastAPI service. Google identity, structured writes, category rules and Groq fallback, SQL reporting, exports, recurring-payment heuristics and both chat endpoints have concrete implementations. Completeness of imported history, cross-device synchronization, session continuity, recurring-payment accuracy and historical answer quality remain partial or unverified.

The strongest reusable pieces are owner-linked transaction IDs, selected date-bounded SQL helpers, deterministic grouping and existing client interfaces. The principal release concerns are unscoped fallback data, cleartext mobile transport, token handling and inconsistent financial definitions. The mobile assistant combines classified SQL reports with context injection. The browser combines keyword replies with an injected annual summary and recurrence count. Neither provides a verified user-exclusive retrieval system.

Before extending chat, resolve isolation, erasure, precision, dates and history contracts. New work would include evidence projections, question-specific retrieval, citations, index synchronization if indexing is chosen, and independent evaluations. No retrieval design has been selected.

**Owner questions**

1. Which build, database schema and migration state are live? Was legacy SMS content purged from active data and backups?
2. Which definitions should govern transfers, refunds, currency, local day boundaries and genuinely repeated payments?
3. What consent, retention and external-provider rules apply to merchant names, questions, summaries and derived representations?
4. Should chat history span platforms, and what must be removed on logout, transaction deletion or account closure?
5. What history sizes, hosting limits, extension permissions, acceptable latency and numerical accuracy criteria should guide later evaluation?
