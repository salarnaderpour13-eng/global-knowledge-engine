#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(printenv GKE_GITHUB_REPOSITORY || true)"
if [[ -z "$REPO" ]]; then
  REPO="salarnaderpour13-eng/global-knowledge-engine"
fi
PUBLISH_RELEASE=0

usage() {
  cat <<'USAGE'
Usage:
  bash scripts/publish_github.sh [--repo OWNER/NAME] [--release]

Builds a sanitized source archive, creates a fresh Git history, and publishes
that clean source to a public GitHub repository. It never pushes the current
working tree or its existing Git history.

Options:
  --repo OWNER/NAME  Public GitHub repository
  --release          Also push the vVERSION tag and trigger the Release workflow
  -h, --help         Show this help

Requires GitHub CLI authentication with permission to create a public repository
(or write to an existing empty public repository).
USAGE
}

while (($#)); do
  case "$1" in
    --repo)
      [[ $# -ge 2 ]] || { echo "--repo requires OWNER/NAME" >&2; exit 2; }
      REPO="$2"; shift 2 ;;
    --release)
      PUBLISH_RELEASE=1; shift ;;
    -h|--help)
      usage; exit 0 ;;
    *)
      echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
done

[[ "$REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || {
  echo "Invalid repository name: $REPO" >&2; exit 2;
}
command -v gh >/dev/null || { echo "GitHub CLI (gh) is required." >&2; exit 1; }
command -v git >/dev/null || { echo "Git is required." >&2; exit 1; }
command -v python3 >/dev/null || { echo "Python 3 is required." >&2; exit 1; }
command -v unzip >/dev/null || { echo "unzip is required." >&2; exit 1; }

if ! gh auth status --hostname github.com >/dev/null 2>&1; then
  echo "GitHub authentication is not available. Run 'gh auth login' and grant repository access." >&2
  exit 1
fi

VERSION="$(sed -n 's/^version = "\(.*\)"/\1/p' pyproject.toml | head -n 1)"
[[ -n "$VERSION" ]] || { echo "Could not read the package version from pyproject.toml." >&2; exit 1; }
TAG="v$VERSION"

if ((PUBLISH_RELEASE)); then
  echo "A GitHub release tag will be pushed: $TAG"
fi

mkdir -p "$ROOT/dist"
ARCHIVE="$ROOT/dist/GKE-Source-$VERSION.zip"
python3 "$ROOT/scripts/package_source.py" --output "$ARCHIVE"

WORKTREE="$(mktemp -d /tmp/gke-github-publish.XXXXXX)"
cleanup() { rm -rf "$WORKTREE"; }
trap cleanup EXIT

unzip -q "$ARCHIVE" -d "$WORKTREE"
cd "$WORKTREE"

# Defensive last check before the first commit.
if find . -type f \( -name '.env' -o -name '.env.*' -o -name 'windows_native.dat' -o -name 'mobile_api.env' -o -name 'secrets.json' -o -name 'credentials.json' \) -print -quit | grep -q .; then
  echo "Sensitive configuration detected in source package; refusing to publish." >&2
  exit 1
fi
if find data -type d \( -name raw -o -name processed -o -name state \) -print -quit 2>/dev/null | grep -q .; then
  echo "Raw/processed/checkpoint data detected in source package; refusing to publish." >&2
  exit 1
fi

git init -b main >/dev/null
LOGIN="$(gh api user --jq .login)"
USER_ID="$(gh api user --jq .id)"
git config user.name "$LOGIN"
git config user.email "$USER_ID+$LOGIN@users.noreply.github.com"
git add -A
git commit -m "Release GKE $VERSION: project graph and GitHub automation" >/dev/null

if gh repo view "$REPO" --json isPrivate >/dev/null 2>&1; then
  PRIVATE="$(gh repo view "$REPO" --json isPrivate --jq .isPrivate)"
  if [[ "$PRIVATE" == "true" ]]; then
    echo "Repository $REPO exists but is private. Refusing to change its visibility automatically." >&2
    exit 1
  fi
  if gh api "repos/$REPO/git/ref/heads/main" >/dev/null 2>&1; then
    echo "Repository $REPO already has a main branch. Refusing to overwrite its history." >&2
    echo "Create a new empty public repository or prepare a reviewed pull request." >&2
    exit 1
  fi
  git remote add origin "https://github.com/$REPO.git"
else
  echo "Creating public repository $REPO ..."
  if ! gh repo create "$REPO" --public --description "Provenance-aware cross-disciplinary research workspace and project knowledge graph" --disable-wiki; then
    echo "GitHub denied repository creation. Re-authorize the GitHub connection with repository creation/write permissions, then rerun this command." >&2
    exit 1
  fi
  git remote add origin "https://github.com/$REPO.git"
fi

if ! git push -u origin main; then
  echo "Initial push failed. No existing remote branch was overwritten." >&2
  exit 1
fi

if ((PUBLISH_RELEASE)); then
  git tag -a "$TAG" -m "GKE $VERSION"
  git push origin "$TAG"
  echo "Release workflow triggered by tag $TAG. Check the GitHub Actions page for its result."
fi

echo
echo "Published sanitized source to https://github.com/$REPO"
echo "Source archive: $ARCHIVE"
echo "The release workflow builds the EXE/source archive and publishes checksums."
