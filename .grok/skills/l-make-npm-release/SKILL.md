---
name: l-make-npm-release
description: Legacy release command for npm only.
user-invocable: true
disable-model-invocation: true
---

Read [the canonical procedure](../../../.agents/skills/l-release/SKILL.md) from repository root path `.agents/skills/l-release/SKILL.md`. Stop if missing. Invoke `l-release npm` with all original arguments unchanged and in order, including `$ARGUMENTS`. Reject conflicting destinations.
