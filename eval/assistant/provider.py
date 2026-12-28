"""Offline scripted completions only."""
import json
from types import SimpleNamespace

from groq.types.chat.chat_completion_message_tool_call import ChatCompletionMessageToolCall


def simulated(case, messages):
    """Script only model decisions. Render numbers from actual tool outputs."""
    expected = case["expected"]
    outputs = [json.loads(m["content"]) for m in messages if m["role"] == "tool"]
    calls, text = [], None
    if not expected["tools"]:
        text = "Could you clarify the metric and time period?"
    elif not outputs:
        args = {k: expected[k] for k in ("start_date", "end_date", "category", "limit")
                if expected[k] is not None}
        calls = [ChatCompletionMessageToolCall(id=f"sim{i}", type="function",
                 function={"name": name, "arguments": json.dumps(args)})
                 for i, name in enumerate(expected["tools"])]
    else:
        row = outputs[-1]
        if "merchants" in row:
            text = "\n".join(f"{m['name']}: ₹{m['amount']}" for m in row["merchants"])
        else:
            labels = {"savings": "Savings", "spend": row.get("category") or "Total spending",
                      "income": "Income", "monthlyTotal": "Monthly subscription total"}
            text = next((f"{label}: ₹{row[key]}" for key, label in labels.items() if key in row),
                        "Unavailable")
    msg = SimpleNamespace(content=text, tool_calls=calls)
    return SimpleNamespace(choices=[SimpleNamespace(message=msg)])
