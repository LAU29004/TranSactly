# CentFluence request summary

> Synthetic example. Eight test requests, mocked model usage and local test timings.

## Overview

| Metric | Value |
|---|---:|
| Requests | 8 |
| Successful | 3 |
| Success rate | 37.5% |
| Error outcomes | 1 |
| Validation outcomes | 1 |
| Fallback outcomes | 3 |
| HTTP errors | 2 |
| Validation events | 1 |
| All fallbacks | 3 |
| Offline requests | 4 |
| Model requests | 1 |
| Malformed or unrelated lines skipped | 0 |

## Latency (ms)

Nested steps overlap. Percentiles use nearest rank.

| Step | Samples | Average | p50 | p95 | Maximum |
|---|---:|---:|---:|---:|---:|
| assistant | 5 | 122.685 | 4.323 | 584.524 | 584.524 |
| authentication | 7 | 1.350 | 1.413 | 3.241 | 3.241 |
| history_persistence | 5 | 1.177 | 0.979 | 1.942 | 1.942 |
| model_inference | 1 | 580.961 | 580.961 | 580.961 | 580.961 |
| model_per_call | 2 | 290.493 | 0.057 | 580.929 | 580.929 |
| offline_processing | 4 | 4.039 | 2.443 | 8.690 | 8.690 |
| reply_verification | 5 | 1.543 | 0.282 | 6.316 | 6.316 |
| response_formatting | 5 | 0.013 | 0.011 | 0.028 | 0.028 |
| tool_execution | 5 | 2.835 | 2.117 | 5.416 | 5.416 |
| tool_validation | 4 | 0.086 | 0.069 | 0.158 | 0.158 |
| total | 8 | 81.692 | 8.524 | 590.212 | 590.212 |

## Tool usage

| Tool | Calls | Failures | p95 (ms) |
|---|---:|---:|---:|
| get_income | 2 | 0 | 3.792 |
| get_spend | 2 | 0 | 1.871 |
| get_subscriptions | 1 | 0 | 3.076 |
| get_top_merchants | 1 | 0 | 1.730 |

## Model usage

- Calls: 2
- Known input tokens: 200
- Known output tokens: 40
- Known total tokens: 240
- Calls missing usage: 0

## Routes

- /api/v1/ai/chat: 5
- /api/v1/chat-insights: 2
- /api/v1/health: 1

## Validation failures

- request / EMPTY_INPUT: 1

## Errors

- AUTH_FAILED: 1

## Fallback reasons

- NO_MATCHING_DATA: 3
