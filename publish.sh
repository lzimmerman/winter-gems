#!/bin/bash
# Publishes the game to its private Cloudflare Worker, behind Cloudflare Access.
#   ./publish.sh                check that the site asks for the Access login, then copy and deploy
#   ./publish.sh --dry-run      copy the game into site/ only (try it: python3 -m http.server -d site)
#   ./publish.sh --placeholder  deploy a blank page: the first deploy, before Access is turned on
#   ./publish.sh --same-version publish without raising the version (players see no notice)
# The site's address is in the file .site, which is not in git: one line, such as
# https://<game>.<account>.workers.dev
# The setup steps are in README.md › Publishing.

# ---- settings for this game ----
# The files and folders the game needs, and nothing else.
FILES=(index.html music.js samples.js manifest.webmanifest icons fonts)
# Where the version is, and the text before and after it on its line.
VERSION_FILE=index.html
VERSION_BEFORE='<meta name="version" content="'
VERSION_AFTER='">'
# The tests to run before each deploy.
run_tests() { node tests/smoke.js; }
# ---- end of settings ----

cd "$(dirname "$0")" || exit 1

# Wrangler needs a newer Node than the Mac's default.
export PATH="$HOME/.nvm/versions/node/v24.1.0/bin:$PATH"
wrangler() { npx --yes wrangler@4 "$@"; }

mode=${1:-deploy}
same_version=no
if [ "$mode" = "--same-version" ]; then same_version=yes; mode=deploy; fi
case "$mode" in deploy|--dry-run|--placeholder) ;; *) echo "Unknown option: $mode"; exit 1 ;; esac

if [ "$mode" = "--placeholder" ]; then
  wrangler deploy --assets ./placeholder || exit 1
  echo
  echo "Deployed the blank page. Now turn on Access (README.md › Publishing), then run ./publish.sh."
  exit 0
fi

for f in "${FILES[@]}"; do
  [ -e "$f" ] || { echo "$f is in FILES but does not exist; nothing was published."; exit 1; }
done

if [ "$mode" = "deploy" ]; then
  # The site must answer with a redirect to the Access login. A 200 means anyone can see it.
  site=$(head -1 .site 2>/dev/null | tr -d '[:space:]')
  if [ -z "$site" ]; then
    echo "No address in .site. Write the site's address there first (README.md › Publishing)."
    exit 1
  fi
  answer=$(curl -s -o /dev/null -m 15 -w '%{http_code} %{redirect_url}' "$site/")
  case "$answer" in
    302*cloudflareaccess.com*) echo "Access is on: $site asks for the login." ;;
    *)
      echo "Refusing to publish: $site answered '$answer' instead of the Access login."
      echo "Turn on Access for the Worker first (README.md › Publishing)."
      exit 1 ;;
  esac

  # Players only hear about a new version when the version goes up. The last version published is
  # in .published (not in git).
  version=$(awk -v a="$VERSION_BEFORE" -v b="$VERSION_AFTER" \
    'index($0, a) == 1 { s = substr($0, length(a) + 1); n = index(s, b); if (n > 1) { print substr(s, 1, n - 1); exit } }' "$VERSION_FILE")
  if [ -z "$version" ]; then echo "No version found in $VERSION_FILE."; exit 1; fi
  if [ "$version" = "$(cat .published 2>/dev/null)" ] && [ "$same_version" = no ]; then
    echo "Version $version was published already, so players would not be offered this one."
    echo "Raise it in $VERSION_FILE and add a note, or use --same-version."
    exit 1
  fi

  run_tests || { echo "The tests failed; nothing was published."; exit 1; }
fi

mkdir -p site
rsync -a --delete --exclude .DS_Store "${FILES[@]}" site/ || exit 1
echo "Copied the game into site/ ($(find site -type f | wc -l | tr -d ' ') files)."

# Every script must at least parse: a quoting slip in a release note can stop a game from starting.
while IFS= read -r f; do
  node --check "$f" || { echo "Syntax error in $f; nothing was published."; exit 1; }
done < <(find site -type f \( -name '*.js' -o -name '*.mjs' \))

if [ "$mode" = "--dry-run" ]; then exit 0; fi

wrangler deploy || exit 1
echo "$version" > .published
echo
echo "Published version $version to $site/"
