# CentFluence Milestone 2 — PARTIAL

## Executive decision

The isolated CPU experiment succeeded. **Database implementation and Milestone 3 are blocked.** The brief requires limiting implementation to independent embedding experiments if the financial foundation is incomplete. No application module, financial rule, production dependency, migration, public endpoint or client was changed. No RAG, backfill or indexing was introduced.

The two available prerequisite documents were CENTFLUENCE_CODEBASE_ANALYSIS.md and CENTFLUENCE_MILESTONE_0_REPORT.md. Milestone 0 final verification, Milestone 1 report, financial semantics, financial query contract and database migration plan were absent. Source inspection confirmed no centralized financial engine, evidence/version contract, Milestone 1 tests or verified local PostgreSQL baseline. This is a source and test gap, not merely missing documentation.

### Source checks

* backend/app/models/transaction.py has owner and integer ID, floating amount, merchant, type, intent, category, confidence and dates, but no currency or monotonic transaction revision. backend/app/repositories/transaction_repository.py scopes duplicate detection by owner plus merchant, amount, type and five-minute window, then commits individual rows. No verified update or erasure synchronization. backend/migrations/remove_sms_storage.py concerns legacy text only.
* backend/app/services/auth/dependencies.py authenticates JWT purpose, subject and expiry and resolves the user. Existing chat_engine.py and context_builder.py under services/chat each contain ten transaction queries with owner predicates. The existing synthetic regression run covers both chatbot paths. These checks do not establish future vector authorization.
* Reporting remains split across home, analytics, dashboard and chat. Existing aggregate differences described in the audit remain unresolved. services/llm/groq_embedding_service.py uses chat completions for classification. Model/model.ipynb experiments with MiniLM similarity. Neither supplies the requested retrieval foundation. No production ONNX dependency was added to backend/requirements.txt.

## Implemented architecture

~~~mermaid
flowchart LR
  F[Closed synthetic fixtures] --> D[Versioned document and SHA-256]
  D --> T[Local WordPiece tokenizer]
  Q[Fixed discovery queries] --> T
  T --> O[Verified ONNX CPU graph]
  O --> P[Masked mean or CLS and L2]
  P --> R[Exact dot product over one fixture set]
  R --> E[Compare with independent judgments]
  Q --> L[Lexical baseline]
  L --> E
~~~

~~~mermaid
flowchart TD
  U[Existing clients] --> J[JWT verification and user lookup]
  J --> S[Existing owner-scoped financial services]
  S --> DB[(Authoritative transactions)]
  X[Separate synthetic process] --> C[Temporary model cache]
  X --> A[Aggregate benchmark output]
~~~

No connection exists between the experiment and application financial data. The optional memory probe imports the app with test-only settings. The corpus is a closed synthetic vocabulary. The document function accepts only named structured fields from fixed combinations, separates observed direction/merchant from inferred labels, marks uncertainty, handles missing fields and hashes version plus formatted text. No metadata IDs, amounts, profiles, budgets or messages enter it. Arbitrary merchant text is rejected rather than cleaned heuristically. This is unsuitable for production merchant coverage. Query and encoder methods are low-level lab tools, not input sanitizers.

## Model results

Model | Dimensions | Graph MB | Peak MiB | Cold ms | Median query ms | Recall@5 | MRR@10 | License
---|---:|---:|---:|---:|---:|---:|---:|---
Binary lexical cosine | vocabulary | — | 37.07 | — | 0.0961 | 0.5741 | 0.5949 | local code
[MiniLM FP32](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) | 384 | 90.405 | 196.95 | 1752.41 | 20.1015 | 0.8981 | 0.8889 | Apache-2.0
[MiniLM INT8 AVX2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/main/onnx) | 384 | 23.047 | 100.59 | 1355.98 | 11.4665 | 0.8981 | 0.8519 | Apache-2.0
[BGE small English v1.5 FP32](https://huggingface.co/BAAI/bge-small-en-v1.5) | 384 | 133.093 | 239.11 | 2173.74 | 79.4562 | 0.9120 | 0.9278 | MIT
[E5 small v2](https://huggingface.co/intfloat/e5-small-v2/tree/main/onnx) | 384 | 34.1 INT8 (published) | — | — | — | — | — | MIT

Choose MiniLM INT8 AVX2 for the next evaluation because it matches FP32 Recall@5 with a 100.59 MiB isolated peak and 11.47 ms median query. BGE has better first-hit quality. INT8 loses rank quality for travel and both MiniLM variants misread commuting. The combined test-import process peaked at 170.46 MiB. All results are synthetic Windows observations. No claim of Render performance or general language accuracy.

See [benchmark](CENTFLUENCE_EMBEDDING_MODEL_BENCHMARK.md) for all K values, hardware, methods, failures and limitations, [deployment guide](CENTFLUENCE_EMBEDDING_DEPLOYMENT_GUIDE.md) for executed script commands, versions, hashes, settings and resource budget, and [database proposal](CENTFLUENCE_VECTOR_DATABASE_DESIGN.md) for read-only SQL and future sequencing. The database proposal requires composite ownership, guarded versioned writes, cascades, owner-first exact ranking and rollback rehearsal. No extension, migration, query plan, storage latency or ANN recall was verified.

## Implementation and Git register

All paths below are new. Existing staged, unstaged and untracked work was preserved. No existing files deleted or edited. Temporary runtime and model binaries live outside Git. No deployment, production data access, migration, commit or push.

Path | Symbols and responsibility | Dependencies and impact
---|---|---
eval/m2/acquire.py | acquire, MODELS pin snapshots and verify downloaded data | Python standard library, optional public download only
eval/m2/encoder.py | Encoder, instance, normalize, verified provide lazy singleton, pooled inference, async offload, bounded admission and validation | Optional local NumPy, ORT, Tokenizers. Disabled unless explicitly enabled
eval/m2/fixtures.py | document, corpus, QUERIES, OWNERS, EXACT_EXCLUDED | Standard library, synthetic cases only
eval/m2/bench.py | main, rank, memory compute rankings and timing | NumPy, psutil and local modules, no SQL
eval/m2/profile_app.py | Script entry point measures combined imports and thread contention | Existing test settings and psutil, standalone process
eval/m2/test_experiment.py | Lab exercises real local INT8 inference and defensive checks | unittest and lab runtime, separate discovery
CENTFLUENCE_MILESTONE_2_REPORT.md | Status, boundaries, tests, file register | Documentation
CENTFLUENCE_EMBEDDING_MODEL_BENCHMARK.md | Comparison and failure analysis | Documentation
CENTFLUENCE_VECTOR_DATABASE_DESIGN.md | Gated proposal and capability check | Documentation only
CENTFLUENCE_EMBEDDING_DEPLOYMENT_GUIDE.md | Reproduction, artifact and capacity plan | Documentation only

## Verification

Suite | Discovered | Passed | Failed | Skipped
---|---:|---:|---:|---:
backend directory, python -B -m unittest discover -s tests | 15 | 14 | 0 | 1
Repository root, python -B -m unittest discover -s eval/m2 -v | 6 | 6 | 0 | 0
Total | 21 | 20 | 0 | 1

Existing PostgreSQL date_trunc test skipped without disposable server. Docker engine pipe unavailable. No Milestone 1 or pgvector suite exists, so these missing tests are not included in skipped counts. The isolated suite checks document privacy, identical fixture rows and empty partition, bad dimensions, non-finite/zero vectors, size and K limits, disabled/missing model behavior, normalized output and one initialization under four callers. The provider was local CPU only. No document or query was sent to an embedding provider. No missing model can interrupt the current backend because it does not import the experiment.

Unverified database cases include bidirectional owner isolation, empty-user retrieval, client owner overrides, foreign owner writes, unsupported metadata filters, ID linkage, freshness, deletion and model-version mismatch. The fixture partition test cannot prove those properties. Existing clients were unchanged and not exercised in this milestone.

## Readiness

**Do not start Milestone 3.** Require the financial contract, owner-derived trusted retrieval boundary, stable version and currency/date semantics, disposable PostgreSQL and pgvector regressions first. Historical indexing lacks a verified source projection. Incremental updates lack change tracking. Idempotency, stale rejection and deletion require actual constraints and transactional tests. Account erasure must cover dependent data and backups. Model upgrades require generation separation and recall checks. Recovery requires a verified authoritative rebuild and rollback rehearsal. None of those lifecycle operations were implemented.
