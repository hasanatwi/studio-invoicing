#!/usr/bin/env bash
# Creates one GitHub issue per backlog item from docs/backlog.json.
# Requires: gh (authenticated) and jq. Run from the repo root.
#   ./scripts/seed-issues.sh            -> creates issues in the current repo
# Then, on the Project board: "Add item" > "Add items from repository" (or
# enable the built-in workflow "Auto-add to project").
set -euo pipefail

command -v gh >/dev/null || { echo "gh CLI not found"; exit 1; }
command -v jq >/dev/null || { echo "jq not found"; exit 1; }

# Create labels (ignore if they already exist)
jq -r '.[].labels[]' docs/backlog.json | sort -u | while read -r l; do
  gh label create "$l" --force >/dev/null
done

jq -c '.[]' docs/backlog.json | while read -r item; do
  title=$(jq -r '.title' <<<"$item")
  body=$(jq -r '"**Story**\n\(.story)\n\n**Acceptance criteria**\n" + ([.criteria[] | "- [ ] " + .] | join("\n")) + "\n\n**Traces to:** \(.refs)"' <<<"$item")
  labels=$(jq -r '.labels | join(",")' <<<"$item")
  gh issue create --title "$title" --body "$body" --label "$labels"
done
