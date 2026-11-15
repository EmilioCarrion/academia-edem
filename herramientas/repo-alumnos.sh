#!/bin/bash
# Publica ramas de academia-api en el repo PÚBLICO de los alumnos (academia-api-alumnos).
#
#   herramientas/repo-alumnos.sh inicial   → s1-start y s1-checkpoint (antes de la sesión 1)
#   herramientas/repo-alumnos.sh s3        → al terminar la clase 3: s3-end (= s4-start) y s4-checkpoint
#
# Ojo: cada sN-start ES la solución de la sesión anterior (sN-start = s(N-1)-end),
# así que las ramas se publican sesión a sesión, nunca todas el primer día.
# Requisitos: el repo público ya existe en GitHub (vacío) y gh está autenticado.
set -euo pipefail
REPO_PUBLICO="${REPO_PUBLICO:-https://github.com/EmilioCarrion/academia-api-alumnos.git}"
cd "$(dirname "$0")/../academia-api"
git fetch -q origin
push() { git -c credential.helper='!gh auth git-credential' push "$REPO_PUBLICO" "$@"; }
case "${1:-}" in
  inicial)
    push origin/s1-start:refs/heads/s1-start origin/s1-checkpoint:refs/heads/s1-checkpoint
    echo "Publicadas s1-start y s1-checkpoint. Rama por defecto en GitHub: s1-start." ;;
  s[1-5])
    n=${1#s}; m=$((n + 1))
    push "origin/s$n-end:refs/heads/s$n-end" "origin/s$m-start:refs/heads/s$m-start" "origin/s$m-checkpoint:refs/heads/s$m-checkpoint"
    echo "Publicadas s$n-end (= s$m-start) y s$m-checkpoint." ;;
  s6)
    push origin/s6-end:refs/heads/s6-end
    echo "Publicada s6-end." ;;
  *) echo "Uso: $0 inicial | s1..s6"; exit 1 ;;
esac
