#!/bin/sh
# Lance un outil TypeScript du dossier tools/ avec Node, sans étape de build séparée.
# Exemple : sh tools/run.sh tools/map.ts bend
set -e
out="${TMPDIR:-/tmp}/terre-noire-tool-$$.mjs"
trap 'rm -f "$out"' EXIT
npx rolldown "$1" --file "$out" --platform node --log-level silent >/dev/null
shift
node "$out" "$@"
