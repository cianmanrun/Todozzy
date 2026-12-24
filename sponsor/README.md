# Optional project-sponsored inference

This directory is a standalone Node serverless function for an invited team. It is disabled on the public Pages deployment. The code never moves funds or converts creator fees. Funding an AI budget and reporting actual onchain income are separate operations.

1. Use a separate OpenRouter project with no BYOK credentials. Issue a dedicated, expiring inference key with a nonrenewing USD limit, include BYOK usage in that limit, and disable auto top-ups. The gateway verifies the cap against the [current key endpoint](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-api-key) before each call. It denies access if the key has no remaining budget, is a management key or has a recurring limit. The upstream key cap governs concurrent billing. Provider rounding and in-flight charges may apply.
2. Deploy only this directory as a Vercel Functions project with Node 22 or newer. Require HTTPS. Configure the following only in the deployment environment. Never put them in Git, build output, or the public site.
   - `GITZEC_ORIGIN` is the exact browser origin, such as `https://cianmanrun.github.io`. CORS is not user authentication.
   - `PROJECT_REPO` is a single case-sensitive GitHub repository name. `PROJECT_ISSUES` is a comma-separated allowlist of issue numbers.
   - `PROJECT_OPENROUTER_KEY` is the restricted provider key. `PROJECT_LIMIT_USD` is the highest accepted total key budget.
   - `PROJECT_PASS` is an independent random access code with at least 32 characters. Give it only to authorized collaborators. Anyone holding it can spend this project's budget. Rotate it to revoke access. The repo and issue filters check the task label, not whether the supplied text is relevant.
3. Disable request body logging. Apply provider and edge rate limits. Verify that an unauthorized POST fails and that an over-budget key cannot run. Set the fixed `sponsorUrl` in `frontend/models.js` to the trusted HTTPS endpoint ending in `/api/run`. Rebuild with `python tools/build.py` from the repository root. Do not use a URL supplied by a visitor.
4. In the workbench, disconnect personal access, select project sponsorship and enter the invitation code. Confirm which budget pays before approval. Responses retain provider-reported usage. Reconcile billing with the provider, never with client-side records alone.

For a shared or public pool, use authenticated per-user quotas and centralized accounting before distributing access. The invitation mode is designed for a single trusted team.
