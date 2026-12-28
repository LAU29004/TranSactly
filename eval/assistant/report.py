import json
from .metrics import summary, percentile


def save(path, state):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, indent=2, ensure_ascii=False) + "\n", encoding="utf8")
    tmp.replace(path)


def render(state):
    meta, rows = state["config"], state["rows"]
    times = [row["ms"] for row in rows]
    lines = ["# CentFluence assistant evaluation", "",
             "**SIMULATED — scripted tool choices. This is not a model benchmark.**",
             "", f"Model: {meta['model']} · {meta['today']} · {meta['timezone']} · seed {meta['seed']}",
             f"Completed: {len(rows)}/50 · Status: {state['status']}", "",
             "| Metric | Correct / eligible | Accuracy |", "|---|---:|---:|"]
    for key, (good, n) in summary(rows).items():
        if n:
            lines.append(f"| {key.replace('_', ' ').title()} | {good}/{n} | {good/n:.1%} |")
    lines += ["", "## Performance", ""]
    for p in (50, 95):
        ms = percentile(times, p / 100)
        lines.append(f"- p{p} latency: {ms} ms" if ms is not None else f"- p{p} latency: n/a")
    lines += ["", "## End-to-end by category", "", "| Category | Passed | Total |", "|---|---:|---:|"]
    for group in sorted({r["group"] for r in rows}):
        subset = [r for r in rows if r["group"] == group]
        lines.append(f"| {group} | {sum(r['passed'] for r in subset)} | {len(subset)} |")
    lines += ["", "## Failures", ""]
    if rows and all(r["passed"] for r in rows):
        lines.append("None among completed questions.")
    for r in rows:
        if r["passed"]:
            continue
        failed = ", ".join(k for k, v in r["checks"].items() if not v)
        lines += [f"### {r['id']} — {r['question']}", "",
                  f"{r['error'] or failed} · {r['ms']} ms", ""]
        for key in ("expected", "calls", "period", "actual", "answer"):
            lines.append(f"- {key}: " + json.dumps(r[key], ensure_ascii=False).replace(chr(96), "'").replace("<", "&lt;"))
        lines.append("")
    return "\n".join(lines) + "\n"


def publish(base, state):
    save(base.with_suffix(".json"), state)
    base.with_suffix(".md").write_text(render(state), encoding="utf8")
