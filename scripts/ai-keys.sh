#!/bin/sh
# Give the copilot another AI model. Run it once per service, where Naksha 3D runs:  ./scripts/ai-keys.sh gemini
# It shows where to get a free key, asks for it, tries it, and saves it in .env.local on this computer only.
set -eu
cd "$(dirname "$0")/.."
LIST="groq nvidia gemini mistral openrouter"
P=${1:-}; [ -n "$P" ] || { echo "Which one? $LIST"; printf '> '; read -r P; }
case "$P" in
  groq)       V=GROQ_API_KEY;       URL=https://console.groq.com/keys;            TRY=https://api.groq.com/openai/v1/models;      HOW="Create API Key. Gives three models." ;;
  nvidia)     V=NVIDIA_API_KEY;     URL=https://build.nvidia.com/settings/api-keys; TRY=;                                           HOW="Sign in, confirm your phone number, then Generate API Key. It starts with nvapi-. NVIDIA's free plan is for trying things out, not for a busy public site." ;;
  gemini)     V=GEMINI_API_KEY;     URL=https://aistudio.google.com/apikey;       TRY=https://generativelanguage.googleapis.com/v1beta/openai/models; HOW="Create API key. On the free plan Google may use the questions to improve its products." ;;
  mistral)    V=MISTRAL_API_KEY;    URL=https://console.mistral.ai/api-keys;      TRY=https://api.mistral.ai/v1/models;           HOW="Choose the free plan, then Create new key. On the free plan Mistral may train on the questions, and allows only two calls a minute on its small models, so it is a last reserve." ;;
  openrouter) V=OPENROUTER_API_KEY; URL=https://openrouter.ai/settings/keys;      TRY=https://openrouter.ai/api/v1/key;           HOW="Create API Key. Free models allow a small number of questions a day." ;;
  *) echo "Choose one of: $LIST" >&2; exit 1 ;;
esac
printf '\n1. Open  %s\n   %s\n\n2. Paste the key here (hidden): ' "$URL" "$HOW"
[ -t 0 ] && { trap 'stty echo' EXIT INT TERM; stty -echo; }; read -r KEY; [ -t 0 ] && { stty echo; trap - EXIT INT TERM; }; echo
case "$KEY" in ""|*[!A-Za-z0-9._~+/=-]*) echo "That does not look like a key. Nothing was saved." >&2; exit 1 ;; esac
if [ -n "$TRY" ]; then # the key goes in through a file, so it never shows in the list of running programs
  C=$(umask 077; mktemp); printf 'header = "Authorization: Bearer %s"\n' "$KEY" > "$C"; S=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -K "$C" "$TRY" || true); rm -f "$C"
  case "$S" in 200) echo "The key works." ;; 401|403|400) echo "The service refused this key (answer $S). Nothing was saved." >&2; exit 1 ;; *) echo "Could not check the key right now (answer $S). Saving it anyway." ;; esac
fi
umask 077; touch .env.local; T=.env.new.local; { grep -v "^$V=" .env.local || true; } > "$T"; [ -z "$(tail -c1 "$T")" ] || echo >> "$T"; printf '%s=%s\n' "$V" "$KEY" >> "$T"; mv "$T" .env.local
printf '\nSaved. Run ./scripts/docker-up.sh and the copilot uses it. The admin panel shows how each model is doing.\n'
