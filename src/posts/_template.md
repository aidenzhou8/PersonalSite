---
title: Example Post Title
date: 2026-11-28
summary: One-sentence description shown in the Writing list.
draft: true
---

Copy this file to `src/posts/your-slug.md` and set `draft: false` (or remove the `draft` line) to publish it at `/writing/your-slug`.

Inline math like $e^{i\pi} + 1 = 0$ and display math render via KaTeX:

$$
\nabla_\theta J(\theta) = \mathbb{E}_{\tau \sim \pi_\theta}\!\left[\sum_{t} \nabla_\theta \log \pi_\theta(a_t \mid s_t)\, A_t\right]
$$

```python
# Fenced code blocks work out of the box (and ignore $ signs)
def advantage(rewards, baseline):
    return rewards - baseline
```
