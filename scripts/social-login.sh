#!/bin/sh
# Turn on a social sign-in button. Run it once per service:  ./scripts/social-login.sh google
# It shows what to paste where, asks for the two keys, and saves them in .env.local on this computer only.
set -eu
cd "$(dirname "$0")/.."
LIST="google microsoft github linkedin facebook discord"
P=${1:-}; [ -n "$P" ] || { echo "Which one? $LIST"; printf '> '; read -r P; }
case "$P" in
  google)    URL=https://console.cloud.google.com/apis/credentials; HOW="Create credentials > OAuth client ID > Web application. The first time, Google asks you to fill in a consent screen: choose External." ;;
  microsoft) URL=https://entra.microsoft.com; HOW="App registrations > New registration. Choose 'any organizational directory and personal Microsoft accounts' and add the address below as a Web redirect. Then Certificates & secrets > New client secret, and copy its Value." ;;
  github)    URL=https://github.com/settings/developers; HOW="OAuth Apps > New OAuth App, then Generate a new client secret." ;;
  linkedin)  URL=https://www.linkedin.com/developers/apps; HOW="Create app, add the product 'Sign In with LinkedIn using OpenID Connect', then open the Auth tab." ;;
  facebook)  URL=https://developers.facebook.com/apps; HOW="Create app, add Facebook Login for the web, then App settings > Basic for the App ID and secret. Publish the app before other people can use it." ;;
  discord)   URL=https://discord.com/developers/applications; HOW="New Application > OAuth2 > Reset Secret." ;;
  *) echo "Choose one of: $LIST" >&2; exit 1 ;;
esac
APP=$( { grep -s '^APP_URL=' .env.docker || true; } | tail -1 | cut -d= -f2-); APP=${APP:-http://localhost:3000}; APP=${APP%/}
N=$(echo "$P" | tr '[:lower:]' '[:upper:]')
printf '\n1. Open  %s\n   %s\n\n2. Where it asks for the redirect (or callback) address, paste exactly:\n   %s/api/auth/oauth/%s/callback\n\n3. Paste the keys here.\n' "$URL" "$HOW" "$APP" "$P"
printf '   Client ID: '; read -r ID
printf '   Client secret (hidden): '; [ -t 0 ] && { trap 'stty echo' EXIT INT TERM; stty -echo; }; read -r SECRET; [ -t 0 ] && { stty echo; trap - EXIT INT TERM; }; echo
case "$ID$SECRET" in *[!A-Za-z0-9._~+/=-]*) echo "Those keys contain a character that should not be there. Nothing was saved." >&2; exit 1 ;; esac
[ -n "$ID" ] && [ -n "$SECRET" ] || { echo "Both keys are needed. Nothing was saved." >&2; exit 1; }
umask 077; touch .env.local; T=.env.new.local
{ grep -v -E "^${N}_CLIENT_(ID|SECRET)=" .env.local || true; } > "$T"
[ -z "$(tail -c1 "$T")" ] || echo >> "$T"
printf '%s_CLIENT_ID=%s\n%s_CLIENT_SECRET=%s\n' "$N" "$ID" "$N" "$SECRET" >> "$T"; mv "$T" .env.local
printf '\nSaved. Run ./scripts/docker-up.sh and the %s button appears on the sign-in page.\n' "$P"
