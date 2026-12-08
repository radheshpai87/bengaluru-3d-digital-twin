#!/bin/sh
# Choose who can open the admin panel. Run it where Naksha 3D runs:
#   ./scripts/admin.sh                        list the accounts
#   ./scripts/admin.sh you@example.com        make this account an admin
#   ./scripts/admin.sh you@example.com remove take it away again
# An account without an email address can be named by its ID. There is no way to become an admin from the website.
set -eu
cd "$(dirname "$0")/.."
[ -f .env.docker ] || { echo "Start Naksha 3D first: ./scripts/docker-up.sh" >&2; exit 1; }
db() { docker compose --env-file .env.docker exec -T db psql -U naksha -d naksha -v ON_ERROR_STOP=1 "$@"; }
LIST="SELECT u.id, u.name, coalesce(u.email, '(none)') AS email, concat_ws(', ', CASE WHEN u.password_hash IS NOT NULL THEN 'password' END, (SELECT string_agg(provider, ', ') FROM identities i WHERE i.user_id = u.id)) AS signs_in_with, u.created_at::date AS joined, u.role FROM users u"
WHO=${1:-}; DO=${2:-add}
[ -n "$WHO" ] || { echo "$LIST ORDER BY u.created_at;" | db -P pager=off; exit 0; }
case "$DO" in add) ROLE=admin; ACT=grant ;; remove) ROLE=member; ACT=revoke ;; *) echo "Use: $0 <email or ID> [remove]" >&2; exit 1 ;; esac
N=$(echo "SELECT count(*) FROM users WHERE email = lower(:'who') OR id::text = :'who';" | db -At -v who="$WHO")
[ "$N" = 1 ] || { echo "No account has that email or ID. Sign up on the website first, then run this again." >&2; exit 1; }
echo "$LIST WHERE u.email = lower(:'who') OR u.id::text = :'who';" | db -P pager=off -v who="$WHO"
# Emails are not confirmed at sign-up, so make sure this really is your account.
printf 'Set this account to "%s"? [y/N] ' "$ROLE"; read -r OK; case "$OK" in y|Y|yes) ;; *) echo "Nothing changed."; exit 0 ;; esac
db -q -v who="$WHO" -v role="$ROLE" -v act="$ACT" <<'SQL'
WITH u AS (UPDATE users SET role = :'role', paused_at = NULL WHERE email = lower(:'who') OR id::text = :'who' RETURNING id) INSERT INTO admin_log (action, target) SELECT :'act', id FROM u;
SQL
[ "$ROLE" = admin ] && echo "Done. Sign in with that account and open /admin." || echo "Done. That account can no longer open the admin panel."
