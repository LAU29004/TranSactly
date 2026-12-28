# Offline embedding experiment guide

No live configuration changes. Only the isolated scripts under eval/m2 consume these options. No FastAPI route, startup hook, vector dependency or background process is installed.

## Reproduce

Use a fresh Python 3.11 environment outside the checkout. From repository root, PowerShell example below. The app-memory probe and existing security tests also require the existing backend environment. Do not provide production settings. Run in a clean shell without production database or external model credentials.

~~~powershell
python -m pip install --only-binary=:all: onnxruntime==1.23.2 tokenizers==0.22.2 numpy==2.4.6 psutil==7.1.0
$env:M2_CACHE = Join-Path $env:TEMP 'centfluence-m2-cache'
python -B eval/m2/acquire.py
$env:M2_EXPERIMENT = '1'
$env:OPENBLAS_NUM_THREADS = '1'
$env:RAYON_NUM_THREADS = '1'
foreach ($name in 'lex','mini','int8','bge') {
  $env:M2_MODEL = $name
  python -B eval/m2/bench.py
}
$env:M2_MODEL = 'int8'
python -B -m unittest discover -s eval/m2 -v
python -B eval/m2/profile_app.py
Remove-Item Env:M2_EXPERIMENT
~~~

The actual run used a temporary pip --target directory on PYTHONPATH, with preinstalled tokenizer, NumPy and psutil. The temporary ONNX install also included flatbuffers 25.9.23, coloredlogs 15.0.1 and humanfriendly 10.0. No production requirements changed. Inference uses only local data files. The profile probe imports backend/tests/test_security.py in a fresh interpreter to bind synthetic settings. It does not start an HTTP server.

## Artifact manifest

M2_CACHE defaults to ~/.cache/centfluence-m2. Files live directly beneath their revision directory. The acquisition script requests public repository metadata and downloads only tokenizer.json and available named graphs below. No repository code is executed. The loader independently checks these SHA-256 digests before use. A missing or corrupt file makes the experiment unavailable. Replace invalid cache files from verified sources before retrying. Run offline after acquisition. The lexical baseline needs no model.

[MiniLM snapshot](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41) — 1110a243fdf4706b3f48f1d95db1a4f5529b4d41, Apache-2.0.

File | Bytes | SHA-256
---|---:|---
tokenizer.json | 466247 | be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037
onnx/model.onnx | 90405214 | 6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452
onnx/model_quint8_avx2.onnx | 23046789 | b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21

[BGE snapshot](https://huggingface.co/BAAI/bge-small-en-v1.5/tree/5c38ec7c405ec4b44b94cc5a9bb96e735b38267a) — 5c38ec7c405ec4b44b94cc5a9bb96e735b38267a, MIT.

File | Bytes | SHA-256
---|---:|---
tokenizer.json | 711396 | d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66
onnx/model.onnx | 133093490 | 828e1496d7fabb79cfa4dcd84fa38625c0d3d21da474a00f08db0f559940cf35

## Hosting assessment

[Render compute plans](https://render.com/docs/compute-plans) list 512 MB and 0.1 CPU for Free. [Render Free limitations](https://render.com/docs/free) include 15-minute idle spin-down and ephemeral files. Free hosting is unsuitable as a production assurance. A future trial should acquire only the selected graph and tokenizer at build time with pinned hashes and license notices. Bundling in the build avoids repeated runtime downloads. Avoid committing binaries or assuming persistent runtime cache. Build egress, installed footprint, AVX2 compatibility and Linux runtime behavior need verification. Disable the feature and revert the build on regression.

Windows INT8 probe, working set in MiB — Python with psutil 18.48, app plus test imports 105.90, first query 164.23, after eight four-document batches from four callers 164.35, process peak 170.46. First lazy query 1499.21 ms. Includes SQLAlchemy, FastAPI and Groq imports, tokenizer, ORT and temporary tensors. Serialized model calls prevent parallel inference. No real DB pool, HTTP traffic, worker duplication or sustained memory test. Working set differs from container memory accounting.

Proposed trial ceiling 320 MiB total process memory, leaving roughly 168 MiB against a conservative decimal 512 MB limit. Use one process, one inference thread, one simultaneous execution, at most four pending/active async calls, 96 tokens and initially batch one. Reject excess work. Test under real throttling and mixed SMS/dashboard traffic before deciding latency budgets. No external embedding fallback. **Render compatibility unverified**.
