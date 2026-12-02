#!/bin/sh
# Vercel "Ignored Build Step" (02/12/2026): exit 0 = skip the build, exit 1 = build.
# Only production (main) is deployed — no preview deployments: the team's free plan has 10 GB
# of deployment storage, shared with play.nexuszone.vn, and previews filled it. Anything
# unknown builds (skipping a real release is worse than one extra build). CI (GitHub Actions)
# still checks every PR.
echo "ignore-step: env=${VERCEL_ENV:-?} ref=${VERCEL_GIT_COMMIT_REF:-?}"
if [ "$VERCEL_ENV" = "preview" ]; then
  echo "Skip: preview deployment."
  exit 0
fi
if [ -z "$VERCEL_ENV" ] && [ -n "$VERCEL_GIT_COMMIT_REF" ] && [ "$VERCEL_GIT_COMMIT_REF" != "main" ]; then
  echo "Skip: branch $VERCEL_GIT_COMMIT_REF is not main."
  exit 0
fi
echo "Build: production."
exit 1
