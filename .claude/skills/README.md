# Project Skills

Project-scoped Claude Code skills for the Patient Report Simplifier repo live here.

## Layout

Each skill is its own subfolder containing a `SKILL.md`:

```
.claude/skills/
  <skill-name>/
    SKILL.md          # required — instructions + frontmatter
    references/        # optional — supporting docs the skill loads on demand
    scripts/            # optional — helper scripts the skill invokes
```

## SKILL.md frontmatter

```markdown
---
name: <skill-name>          # kebab-case, matches folder name
description: <one line describing when to use this skill>
---

Instructions the skill loads into context when invoked.
```

## Invoking

Once a skill folder is added here, it's available in this repo as `/<skill-name>` (or via the
Skill tool) for anyone using Claude Code in this project.

No skills have been added yet — this folder is scaffolding for when one is needed (e.g. a
"regenerate PRD acceptance criteria" or "run the OCR pipeline locally" skill as the project grows).
