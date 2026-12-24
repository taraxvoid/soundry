#!/usr/bin/env bash
# Spike for taraxvoid/voidflow#595: is the per-Worker deploy token enough for
# `cf deploy`? This is a REAL deploy to soundryomaha.org. Do not merge.
# Undo with: bunx wrangler rollback --env prod
set -euo pipefail
cd "$(dirname "$0")/.."
export CF_SEND_TELEMETRY=false
# voidflow before 1.20 does not strip these; any of them could hide a missing grant.
unset CLOUDFLARE_API_KEY CLOUDFLARE_EMAIL CF_API_KEY CF_EMAIL CF_API_TOKEN CLOUDFLARE_AUTH_PROFILE

: "${PUBLIC_TURNSTILE_SITE_KEY:?set it to the TURNSTILE_SITE_KEY repo variable}"

# `cf build` runs `astro build` only and emits no Build Output for this site,
# so build with Astro and let Wrangler's cf bundler package dist/.
rm -rf dist .cloudflare/output
bun run build
bunx cf-wrangler build --mode prod

out=.cloudflare/output/v1/workers/default
[ "$(jq -r .name "$out/worker.config.json")" = soundry-prod ] ||
    { echo 'Build Output is not for soundry-prod' >&2; exit 1; }
# The bundler accepts an empty dist/, which would deploy a blank site.
diff -r dist "$out/assets" && [ -s "$out/assets/index.html" ] ||
    { echo 'Build Output assets do not match dist/' >&2; exit 1; }

if [ "${1:-}" = --dry-run ]; then
    exec bunx cf deploy --prebuilt --mode prod --dry-run
fi

fnox proxy run -- bun run voidflow try tokens prod -- \
    bunx cf deploy --prebuilt --mode prod --message 'voidflow#595 cf deploy check'

for host in soundryomaha.org omahasoundry.org; do
    curl -fsS -o /dev/null -w "$host %{http_code}\n" "https://$host/"
done
