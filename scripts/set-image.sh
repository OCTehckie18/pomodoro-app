#!/usr/bin/env bash
# Point k8s/kustomization.yaml at a specific image.  Usage: scripts/set-image.sh <name> <tag>
set -euo pipefail
name="${1:?image name required}"; tag="${2:?image tag required}"
file="$(dirname "$0")/../k8s/kustomization.yaml"
sed -i -E "s#^(\s*newName:).*#\1 ${name}#; s#^(\s*newTag:).*#\1 ${tag}#" "$file"
grep -A3 '^images:' "$file"
