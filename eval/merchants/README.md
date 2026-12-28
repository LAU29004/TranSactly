# CentFluence merchant benchmark

[Open the 200-row review sheet](data/merchants.csv) · [Category guide](../labeling_guide.md)

## Review

Edit only the last three columns in the CSV. Keep the header and all rows.
Row order does not matter. The runner checks IDs, synthetic names, directions
and generic intents against the seed so real account data cannot replace the
inputs. The example names are fictional and may coincidentally resemble names
in use. No transaction history or external merchant file is imported.

- Enter one exact **expected_category** from the list below.
- Set **verified** to **true** when confident. Leave uncertain rows false.
- **notes** is optional and discarded before evaluation. Do not enter private
  data. Keep the file as UTF-8 CSV.

Food, Shopping, Travel, Entertainment, Income, Transfer, Bills, Education,
Healthcare, Utilities, Home Improvement, Others.

Use the guide for ambiguous cases. For example, credit transfers can still be
Transfer even though the production credit rule predicts Income. An unclear
label may stay unverified. A verified Others is a scored category. Predictions
of Other map to Others and Subscriptions to Entertainment.

## Run from the repository root

Use the existing backend Python 3.11 environment. Each command runs in a fresh
process. No new packages, cloud account or environment file are needed.

```powershell
python -B -m eval.merchants.runner --validate-only
python -B -m eval.merchants.runner
python -B -m eval.merchants.runner --sample
python -B -m unittest discover -s eval/merchants/tests
```

The normal run scores only verified rows. With no verified labels the score
and latency columns show N/A. The sample uses 16 separate labelled fixtures
and never edits the spreadsheet. The optional command
`python -B -m eval.merchants.seed` creates the original sheet only if missing
(seed 42). It refuses to overwrite an existing file.

## What the comparison measures

| Strategy | Path |
|---|---|
| rules | Existing decision engine with memory lookup bypassed, model branch off and generic intent. Includes credit, lookup, prior, keyword and person rules. |
| llm_mock | Existing primary category classifier called directly for each merchant. The prompt receives a merchant label only. |
| hybrid_mock | Existing decision engine with empty memory and simulated primary and secondary model branches on demand. |

The completions are deterministic keyword-based test doubles. Neither review
labels nor notes are supplied to the predictors. The scores illustrate
pipeline behavior on synthetic examples. They cannot establish actual Llama
quality or its improvement over rules. The app's live gateway remains off.
The sample and review sheet are not representative of production prevalence
or real merchant lookup hit rates.

The runner reuses the assistant evaluation sandbox, checks the in-memory
SQLite binding, creates an empty merchant-memory table and sets SQLite
query-only mode. It replaces both references to the save function with
a counter, blocks non-SELECT statements and checks memory again at exit.
SDK construction and external connections are blocked. Reports are written
only after the isolation checks finish. Suppressed writes count save requests,
not inserted records.

## Reports

Each run writes Markdown, JSON, a predictions CSV and a confusion-matrix CSV
under `reports/`, with a shared UTC timestamp. Rows in the matrix are verified
categories and columns are predictions. Reports are ignored by Git.

Accuracy is the fraction correct. Class F1 is twice true positives divided by
the sum of actual and predicted counts. Undefined ratios show N/A. Macro F1
averages classes with verified support; weighted F1 weights those classes by
support. Others rate is the share predicted Others, including valid Others.

Timing uses the local monotonic performance counter around classification.
It includes the classifier, applicable database reads, in-process mocks and
response parsing, excluding environment setup and reporting. The p50 and
p95 columns use nearest rank. Higher percentiles are sensitive to startup
overhead on small samples. Model call reduction compares simulated hybrid
calls to one primary call per LLM-only row. Secondary calls count separately.
Reduction can be negative. Each strategy has $0 actual API expenditure.
Live inference cost, token usage and network latency are unmeasured.
