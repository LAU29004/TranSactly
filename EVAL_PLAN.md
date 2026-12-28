# Evaluation Pipeline Plan: CentFluence Transaction Categorizer

## 1. System Architecture & Categorization Pipeline Summary

### 1.1 How Transactions Flow (In to Out)
- **SMS / Input Ingestion**:
  - Entry point: [`process_single_transaction`](file:///d:/TranSactly/backend/app/services/pipeline/transaction_pipeline.py#L39-L174) in [`backend/app/services/pipeline/transaction_pipeline.py`](file:///d:/TranSactly/backend/app/services/pipeline/transaction_pipeline.py).
  - Also exposed via batch processor: [`process_transactions`](file:///d:/TranSactly/backend/app/services/pipeline/transaction_pipeline.py#L175-L197).
- **Cleaning & Parsing**:
  - SMS Cleaner: [`backend/app/services/cleaner/sms_cleaner.py`](file:///d:/TranSactly/backend/app/services/cleaner/sms_cleaner.py) (filters out OTPs, spam, rewards, promo keywords).
  - Entity Extraction:
    - Amount: [`backend/app/services/parser/amount_extractor.py`](file:///d:/TranSactly/backend/app/services/parser/amount_extractor.py).
    - Transaction Type (credit / debit): [`backend/app/services/parser/transaction_type.py`](file:///d:/TranSactly/backend/app/services/parser/transaction_type.py).
    - Merchant: [`backend/app/services/parser/merchant_extractor.py`](file:///d:/TranSactly/backend/app/services/parser/merchant_extractor.py) (regex matching patterns like `to <vendor>`, `at <vendor>`, `<vendor> subscription/ride/order`).
    - Intent: [`backend/app/services/intelligence/intent_engine.py`](file:///d:/TranSactly/backend/app/services/intelligence/intent_engine.py) (rule-based keywords for salary, subscription, transfer, etc.).
- **Decision Engine (Hierarchical Cascade)**:
  - Located in [`backend/app/services/intelligence/decision_engine.py`](file:///d:/TranSactly/backend/app/services/intelligence/decision_engine.py#L79-L140).
  - **Stage 1 (Credit Rule)**: If `transaction_type == "credit"` -> `Income` (confidence: 1.0).
  - **Stage 2 (Merchant Intelligence & Priors)**: Static lookup dictionaries ([`merchant_intelligence.py`](file:///d:/TranSactly/backend/app/services/intelligence/merchant_intelligence.py) and [`merchant_priors.py`](file:///d:/TranSactly/backend/app/services/intelligence/merchant_priors.py)) with ~1.0 confidence.
  - **Stage 3 (Keyword Classification)**: Direct substring matching against `KEYWORD_CATEGORIES` (confidence: 0.95). Stores match into SQLite/PostgreSQL merchant memory.
  - **Stage 4 (Database Memory)**: Checks `merchant_memory` table via [`merchant_repository.py`](file:///d:/TranSactly/backend/app/repositories/merchant_repository.py) for past user-confirmed/high-confidence categorization.
  - **Stage 5 (Person Detection)**: Heuristic check [`is_person_name`](file:///d:/TranSactly/backend/app/services/intelligence/decision_engine.py#L62-L74) -> categorizes as `Transfer` (confidence: 0.99).
  - **Stage 6 (Semantic AI / Groq LLM)**:
    - Calls [`classify_text_via_groq`](file:///d:/TranSactly/backend/app/services/llm/groq_embedding_service.py#L10-L41).
    - Fallback call to [`classify_merchant`](file:///d:/TranSactly/backend/app/services/llm/groq_llm_service.py#L96-L160) if confidence < 0.55.
  - *(Note on Notebook Prototype)*: [`Model/model.ipynb`](file:///d:/TranSactly/Model/model.ipynb) contains the original SentenceTransformers prototype (`all-MiniLM-L6-v2`) computing cosine similarity against category context texts with intent fusion weights.

### 1.2 Prompt & LLM Call Code
- **Groq Llama 3.3 Direct Classification**:
  - File: [`backend/app/services/llm/groq_embedding_service.py`](file:///d:/TranSactly/backend/app/services/llm/groq_embedding_service.py#L18-L30)
  - Model: `llama-3.3-70b-versatile`
  - Temperature: `0.0`, `max_tokens: 15`
  - Prompt:
    ```text
    Analyze the following financial transaction detail: '{text}'.
    Select the most appropriate category from this exact list: [{options_str}].
    Respond with ONLY the exact category name from the list. Do not include explanation, thinking, or markdown.
    ```
- **Fallback Merchant Classifier**:
  - File: [`backend/app/services/llm/groq_llm_service.py`](file:///d:/TranSactly/backend/app/services/llm/groq_llm_service.py#L103-L130)
  - Model: `llama-3.3-70b-versatile`
  - Output: Structured JSON `{"category": "<category>", "confidence": <float>}`.

### 1.3 Embedding & Vector Store Setup
- **Production Backend State**:
  - There is currently **no standalone vector database** (such as Chroma, FAISS, Pinecone, or Qdrant) deployed in the backend. As noted in [`README.md`](file:///d:/TranSactly/README.md) and [`groq_embedding_service.py`](file:///d:/TranSactly/backend/app/services/llm/groq_embedding_service.py), the prototype embedding model was replaced with Groq API direct LLM inference to minimize Render free-tier memory usage.
- **Reference Semantic Prototype**:
  - File: [`Model/model.ipynb`](file:///d:/TranSactly/Model/model.ipynb#L49-L51)
  - Embedding Model: `sentence-transformers/all-MiniLM-L6-v2`
  - Similarity function: `sentence_transformers.util.cos_sim`
  - Retrieval Strategy: Cosine similarity matching transaction/merchant embedding against pre-defined `CATEGORY_CONTEXTS` text representations, fused with intent weights.
- **Evaluation Implication**: The evaluation pipeline will support evaluating both the current production pipeline and a real vector-retrieval RAG baseline (using Chroma / FAISS / in-memory vector store with configurable top-$k$, chunking, embedding models, and rerankers).

### 1.4 Category Schema
The canonical categories defined in [`backend/app/services/intelligence/decision_engine.py`](file:///d:/TranSactly/backend/app/services/intelligence/decision_engine.py#L15-L27) are:
1. `Food`
2. `Shopping`
3. `Travel`
4. `Entertainment`
5. `Income`
6. `Transfer`
7. `Bills`
8. `Education`
9. `Healthcare`
10. `Utilities`
11. `Home Improvement`
12. `Others` (Default fallback)

*(Note: `backend/app/services/llm/groq_llm_service.py` lists a slightly condensed set: Food, Shopping, Travel, Entertainment, Bills, Income, Transfer, Healthcare, Education, Other).*

### 1.5 Sample Transaction Data
- Found in [`Model/model.ipynb`](file:///d:/TranSactly/Model/model.ipynb#L63-L85):
  - 10 Indian banking SMS examples (e.g., Swiggy, Dominos, Netflix, Spotify, Amazon, Uber, Employer Corp salary, Rahul Sharma UPI transfer, Electricity bill).
- Found in mock records in [`backend/app/routes/transaction_routes.py`](file:///d:/TranSactly/backend/app/routes/transaction_routes.py) and test fixtures.

---

## 2. Proposed `/eval` Folder Structure

```text
eval/
├── data/
│   ├── golden_dataset.json           # Ground-truth labeled transactions
│   ├── golden_dataset_template.json  # Schema template for adding test samples
│   └── category_contexts.json        # Reference category descriptions/exemplars for RAG
├── baselines/
│   ├── __init__.py
│   ├── keyword_baseline.py           # Pure keyword / regex rule matcher
│   ├── zero_shot_llm.py              # Zero-shot Groq Llama / alternative LLM (no RAG/memory)
│   └── rag_retriever.py              # Vector store retrieval baseline (embeddings + top-k)
├── metrics/
│   ├── __init__.py
│   ├── classification_metrics.py     # Accuracy, Precision, Recall, F1 (macro/weighted), Confusion Matrix
│   └── retrieval_metrics.py          # Recall@k, Precision@k, MRR (Mean Reciprocal Rank), Hit Rate
├── ablations/
│   ├── __init__.py
│   ├── run_ablations.py              # Parametric runner for k, embeddings, chunking, rerankers
│   └── ablation_configs.yaml         # Matrix configs: k=[1, 3, 5], models=[all-MiniLM-L6-v2, text-embedding-3-small, etc.]
├── results/                          # Ignored from git or tracked as benchmark runs
│   └── .gitkeep                      # Stores timestamped JSON/CSV/markdown evaluation reports
├── runners/
│   ├── __init__.py
│   └── pipeline_adapter.py           # Clean wrapper around production categorization pipeline without altering prod code
├── eval.py                           # Main CLI entry point: run full suite, specific baseline, or ablations
└── requirements-eval.txt             # Isolated eval dependencies (scikit-learn, pandas, chromadb/faiss, etc.)
```

---

## 3. Detailed Evaluation Steps & Methodology

### 3.1 Step 1: Labeled Test Set Template
Define a strict, reproducible schema for golden test cases:
```json
[
  {
    "id": "tx_001",
    "raw_sms": "A/c debited by Rs 240 for UPI payment to Swiggy on 12-10-26",
    "extracted_merchant": "Swiggy",
    "amount": 240.0,
    "transaction_type": "debit",
    "ground_truth_category": "Food",
    "ground_truth_context_id": "cat_food_01",
    "difficulty": "easy",
    "notes": "Common delivery merchant"
  }
]
```

### 3.2 Step 2: Baselines to Benchmark
1. **Keyword / Rules Baseline**: Only uses regex patterns, merchant prior dictionaries, and keyword matching.
2. **Zero-Shot LLM Baseline**: Direct LLM classification prompt without database memory or retrieved semantic contexts.
3. **Vector RAG Baseline**: Embedding-based vector index of category descriptions and merchant catalogs, retrieving top-$k$ contextual examples fed into the prompt.
4. **Current Production Pipeline**: The hybrid cascade ([`decision_engine.py`](file:///d:/TranSactly/backend/app/services/intelligence/decision_engine.py)).

### 3.3 Step 3: Evaluation Metrics
- **Classification Metrics**:
  - Overall Accuracy.
  - Per-category Precision, Recall, and F1-score.
  - Macro F1 and Weighted F1.
  - Text-based and plot-friendly Confusion Matrix.
  - Unknown/Fallback rate (frequency of assigning `Others`).
- **Retrieval Metrics (for Vector Store / RAG)**:
  - $\text{Recall}@k$ ($k \in [1, 3, 5]$).
  - $\text{MRR}$ (Mean Reciprocal Rank).
  - Context Relevance / Hit Rate at top-$k$.

### 3.4 Step 4: Ablation Studies
Systematic grid-search comparing:
- **Retrieval $k$ value**: $k = 1, 3, 5, 10$.
- **Embedding Models**: `sentence-transformers/all-MiniLM-L6-v2`, `BAAI/bge-small-en-v1.5`, or OpenAI / Voyage / HuggingFace embeddings.
- **Reranker Impact**: Comparing dense retrieval vs. Dense + Cross-Encoder Reranker (e.g. `cross-encoder/ms-marco-MiniLM-L-6-v2`).
- **Context representation**: Raw category name vs. Keyword bundle vs. Exemplar transaction sentences.

### 3.5 Step 5: `eval.py` CLI Entry Point
Rich CLI using `argparse`:
- `--mode [all | current | baselines | ablations | retrieval]`
- `--dataset [path/to/data.json]`
- `--k [int]`
- `--output-dir [eval/results/]`
- Auto-generates a Markdown summary and detailed JSON in `eval/results/<timestamp>_summary.md`.

### 3.6 Step 6: GitHub Actions Workflow (`.github/workflows/eval.yml`)
- Automates continuous evaluation on Pull Requests and pushes to `main`.
- Runs the test suite against the golden dataset (mocking external API keys if secrets are not available, or running dry-run mode).
- Posts or stores benchmark reports as workflow artifacts.

---

## 4. Evaluation Rules & Constraints
1. **Isolated Code**: All eval scripts, baselines, datasets, and utilities live strictly under `/eval`.
2. **No Production Mutation**: Production code in `backend/` must not be modified for eval purposes without explicit user approval.
3. **No Synthetic Hallucinations / Invented Results**: Never invent or fabricate ground-truth labels, mock outputs, or metric benchmark scores.
4. **Result Artifacts**: All benchmark runs must output structured JSON and Markdown reports under `eval/results/`.

---

## 5. Items Needed from User
1. **Golden Dataset / SMS Samples**: Real or representative anonymized SMS transactions with verified category labels (aiming for 50-200 samples across all 11+ categories).
2. **Category Schema Confirmation**: Confirmation of whether `Utilities` and `Bills` should remain separate categories or merged, and whether `Others` should be counted as misclassification or an acceptable fallback.
3. **API Access**: Whether you prefer evaluation to run against real Groq API (`GROQ_API_KEY`) or support an offline mock/replay mode for CI testing.

