# CentFluence synthetic embedding benchmark

## Decision

Prefer **MiniLM INT8 AVX2 for the next isolated evaluation**. Its graph is 74.5% smaller than MiniLM FP32. In this run it preserved Recall@5 and lowered median query latency by 43%, but MRR@10 fell 0.037 and Recall@3 fell 0.0462. BGE led on first-hit quality and achieved perfect Recall@10 here. Its 1.39 percentage point Recall@5 advantage over INT8 costs an additional 138.52 MiB peak working set. The decision prioritizes constrained CPU and memory for a five-candidate experiment. No production quality threshold has been established.

Model | Dimensions | Graph MB | Peak MiB | Cold ms | Median query ms | Recall@5 | MRR@10 | License
---|---:|---:|---:|---:|---:|---:|---:|---
Binary lexical cosine | vocabulary | — | 37.07 | — | 0.0961 | 0.5741 | 0.5949 | local code
[MiniLM FP32](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) | 384 | 90.405 | 196.95 | 1752.41 | 20.1015 | 0.8981 | 0.8889 | Apache-2.0
[MiniLM INT8 AVX2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/main/onnx) | 384 | 23.047 | 100.59 | 1355.98 | 11.4665 | 0.8981 | 0.8519 | Apache-2.0
[BGE small English v1.5 FP32](https://huggingface.co/BAAI/bge-small-en-v1.5) | 384 | 133.093 | 239.11 | 2173.74 | 79.4562 | 0.9120 | 0.9278 | MIT
[E5 small v2](https://huggingface.co/intfloat/e5-small-v2/tree/main/onnx) | 384 | 34.1 INT8 (published) | — | — | — | — | — | MIT

All numerical performance values are local observations from eval/m2/bench.py. Sizes exclude tokenizer and runtime. A dash denotes no observation or inapplicability. Model links establish source and licensing. See the deployment guide for artifact hashes.

## Candidate review

* [MiniLM card](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) — approximately 22.7M parameters, six layers, English WordPiece tokenizer, default 256 wordpieces, no prefix. Use attention-masked mean over last hidden states, then L2 normalization. The upstream ONNX folder supplies both standard and CPU quantized graphs. Short labels fit comfortably.
* [BGE card](https://huggingface.co/BAAI/bge-small-en-v1.5) — approximately 33.4M parameters, 12 layers, English WordPiece, 512 tokens. Use CLS then L2 normalization, no document prefix. The query instruction used was “Represent this sentence for searching relevant passages: ”. The pinned upstream tree exposed only a standard ONNX graph. Local quantization would require separate validation. Strongest tested MRR.
* [E5 card](https://huggingface.co/intfloat/e5-small-v2) — approximately 33M parameters, 12 layers, 512 tokens, BERT tokenizer, masked average and L2 normalization. Prefix asymmetric inputs with `query: ` and `passage: `. The [publisher directory](https://huggingface.co/intfloat/e5-small-v2/tree/main/onnx) lists O4 and AVX512 VNNI quantized artifacts. The latter is CPU-specific and that ISA is unverified on the target. No third download given the two verified CPU alternatives. Startup, memory and financial ranking unknown.
* These are English encoders. Neither spelling robustness nor Hinglish support can be assumed. All three publish permissive license labels. Preserve license and notice files on redistribution and verify the exact revision's terms before release. No separate commercial-use prohibition was identified in the cited model cards.

## Method

Windows x64, Python 3.11.7, Intel Family 6 Model 186 Stepping 2, 16 logical CPUs reported. Exact processor brand unavailable via CIM. No CPU quota simulation. ONNX Runtime 1.23.2 CPU provider, one intra/inter thread, arena disabled. Tokenizers 0.22.2, NumPy 2.4.6, psutil 7.1.0. Commands in deployment guide. Fresh interpreter for each variant. Timings are one sequential run under variable host load, not confidence intervals. Initialization includes lazy native imports, SHA verification, tokenizer and session creation after common Python imports. No download or disk cache flush included.

eval/m2/fixtures.py fixes 30 synthetic owner-one rows and 18 hand-authored query sets before scoring. IDs are one-based. A second fixture shares two rows and a third has none. Only the first partition is ranked. No claim of authorization testing follows. Coverage includes dining, delivery, groceries, taxis, public transit, petrol, pharmacy, tuition, media, shopping, utilities, travel, housing, transfers, salary, refunds and unknowns. Repeated purchases count separately. No generated labels, transaction metadata, bank messages or enrichment. The curated category words favor lexical overlap. Exact financial questions are separately excluded and must be evaluated by deterministic methods later.

The lexical baseline uses lowercase alphabetic binary term cosine. Dense scores use a normalized matrix dot product. Stable full sort resolves ties by fixture order. The last document encoding pass (chunks of eight) supplies the search matrix. Each query runs singly three times, 54 observations per method. Quality uses first-pass results. Precision divides hits by K, recall by relevant count and nDCG uses binary gain with log2 rank discount and ideal ordering truncated at K. Values are macro means. Reciprocal rank is zero when the first ten contain no hit.

Method | P/R/nDCG @3 | P/R/nDCG @5 | P/R/nDCG @10
---|---|---|---
Lexical | .3148/.5046/.5109 | .2222/.5741/.5378 | .1333/.6574/.5716
MiniLM | .5185/.8981/.8838 | .3111/.8981/.8767 | .1722/.9444/.8999
INT8 | .4815/.8519/.8367 | .3111/.8981/.8544 | .1722/.9444/.8765
BGE | .4815/.8565/.8599 | .3000/.9120/.8770 | .1778/1/.9197

Method | Query p50/p95 ms | Search p50/p95 ms | Combined p50/p95 ms | Docs/s batch 1 / 4 / 8 | Baseline / loaded / final RSS MiB
---|---|---|---|---|---
Lexical | .0961/.7708 | .0525/.1915 | .1478/.9340 | — | 35.40/—/37.07
MiniLM | 20.1015/28.4953 | .1093/.2582 | 20.2803/28.6358 | 17.06/16.67/14.32 | 35.58/154.65/155.64
INT8 | 11.4665/18.1970 | .1201/.2235 | 11.5814/18.3105 | 33.80/31.60/26.67 | 35.34/92.98/93.43
BGE | 79.4562/109.5412 | .1291/.2301 | 79.5673/109.6985 | 8.53/8.14/7.72 | 35.60/196.87/201.13

Combined time excludes SQL, authentication and network. Batch one was fastest per document on this small run. No inference about database latency or sustained throughput is warranted.

## Ranking failures

INT8 top IDs in query order were 3, 2, 9, 24, 16, 14, 7, 11, 9, 21, 19, 24, 25, 15, 23, 18, 30, 26. Eating outside returned abbreviated delivery instead of dining. Travel returned a taxi, commuting returned salary and Hinglish rent returned a flight. BGE corrected the first three but mapped rent to salary and music to another subscription. All dense methods ranked fuel correctly for the petrol Hinglish query. The ambiguous Prime shopping query ranked correctly. A successful medicines hit does not establish robustness to the deliberately miscategorized Apollo row. A generic unknown label can match unknown queries without revealing anything useful about XP. No abstention threshold, adversarial quality guarantee or significance claim. More independent held-out, multilingual and no-match judgments are needed.
