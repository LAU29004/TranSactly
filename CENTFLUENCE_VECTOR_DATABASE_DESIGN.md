# CentFluence vector database design — gated proposal

**No database implementation or migration.** The working tree lacks the Milestone 1 contract, versioned transaction lifecycle and verified PostgreSQL baseline required by the brief. This document is a design review only. No connection to Neon, extension creation, schema changes, backfill or database benchmark occurred.

## Read-only capability check

Owner-run separately on an authorized database. No ledger data is read. Extension visibility and database CREATE privilege alone do not prove managed installation rights.

~~~sql
BEGIN READ ONLY;
SELECT current_setting('server_version') AS server_version,
       has_database_privilege(current_database(), 'CREATE') AS can_create;
SELECT name, default_version, installed_version
FROM pg_available_extensions WHERE name = 'vector';
SELECT extversion FROM pg_extension WHERE extname = 'vector';
SELECT to_regtype('vector') AS visible_vector_type,
       to_regoperator('<=>(vector,vector)') AS cosine_operator;
ROLLBACK;
~~~

[Neon documents pgvector](https://neon.com/docs/extensions/pgvector) and extension setup via CREATE EXTENSION IF NOT EXISTS vector. Production availability, search path, version and privileges remain unknown. [pgvector](https://github.com/pgvector/pgvector) documents exact search, cosine distance via <=>, cosine similarity as one minus distance, and vector_cosine_ops for approximate indexes. [pgvector-python](https://github.com/pgvector/pgvector-python#sqlalchemy) provides SQLAlchemy VECTOR and cosine_distance expressions. Future integration would use a tested compatible Python package with the existing SQLAlchemy 2 and psycopg2 driver. No dependency added.

## Proposed invariants

1. Existing backend/app/models/transaction.py defines integer id and user_id, Float amount, free string categories, naive DateTime and no durable revision. Its updated_at is not a safe indexing cursor. Resolve the authoritative revision and financial evidence contract before binding a vector table.
2. Candidate transaction_embeddings columns would be bigint identity primary key, required integer user_id and transaction_id, required vector(384), embedding_model, immutable embedding_model_version including graph digest and pooling policy, document_version, content_fingerprint, transaction_version and database-generated timestamptz created_at/updated_at. No copied SMS, prompt, merchant text, amounts or profiles. Fingerprints are sensitive and unsuitable as access tokens. Different dimensions require a separately validated table or partition.
3. Require parent uniqueness on (user_id,id) and a composite foreign key (user_id,transaction_id) to that exact pair with ON DELETE CASCADE and no owner reassignment. An independent user FK and transaction FK alone do not establish ownership. Account erasure must delete authoritative rows and validate derived removal, backups and retention separately. Current account-erasure lifecycle is absent.
4. Unique (user_id,transaction_id,embedding_model,embedding_model_version,document_version) supports parallel generations. Validate dimension, finite coordinates, nonzero norm and current owner before mutation. Generate outside the transaction, then lock and recheck the owner's parent revision before idempotent upsert. Skip unchanged fingerprints at equal revision. Never let old work overwrite newer versions. Reject stale versions on reads even during rebuilds.

## Retrieval contract for later validation

Only a verified B/services/auth/dependencies.py user may set owner (B denotes backend/app). Use a parameterized SQLAlchemy join on both IDs. Require both owner predicates, matching parent revision, active model, artifact and document generation. Recheck the deterministic fingerprint for returned candidates if revision discipline is uncertain. Apply typed bounded date, category, merchant, direction and amount predicates to authoritative rows before top K. Reject unknown filters, invalid dimensions and limits. Order ascending cosine distance then transaction ID. Return only verified evidence and explicit empty/unavailable states. Never pass vectors to clients. No threshold justified yet. No raw user question converted to SQL.

For the first disposable trial use exact search with ordinary B-tree owner/generation and owner/date indexes as candidates. No index selection based on timing is possible yet. Approximate HNSW offers graph search with greater build memory. IVFFlat requires representative training and probe tuning. Candidate filtering can underfill K or lower recall. Compare both against exact results under identical owner selectivity before considering either. No global candidate list should leave SQL.

## Gated rollout and measurement plan

After prerequisite sign-off, version separately the extension prerequisite, parent constraints, derived table, indexes and read validation. Test on a disposable local PostgreSQL with matching extension. Verify constraints, deliberate cross-owner insert rejection, version conflicts, orphan rejection, updates, cascades, permission boundaries, erasure, rollback and restore. Disable reads first on rollback, return to a previous compatible generation, then retire only verified derived objects. Never remove a shared extension or authoritative financial rows as vector rollback.

Total synthetic rows | Owners with rows | Rows per owner | Vector payload only at 1544 bytes per row
---:|---:|---:|---:
100 | 10 | 10 | 154400 B
1000 | 10 | 100 | 1544000 B
10000 | 10 | 1000 | 15440000 B
50000 | 10 | 5000 | 77200000 B

These are **planned sizes and arithmetic**, using the [pgvector vector storage formula](https://github.com/pgvector/pgvector#vector-type), not measured disk usage. Add an empty owner and skewed runs with one large owner. Record single/batched inserts, EXPLAIN (ANALYZE, BUFFERS), cold/warm latency distributions, rows filtered, memory, relation/index sizes and exact-vs-ANN recall under multiple filters. None of those PostgreSQL measurements were run. No SQLite or local matrix result establishes pgvector correctness.
