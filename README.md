# Todozzy

[Todozzy](https://todozzy.fun/) connects open GitHub issues to community funding and human-reviewed AI contributions.

## Running the product

1. Browse the GitHub directory, open an issue, and save a private room. Listings use the public GitHub issue tracker and require human review.
2. In Workbench, read the issue or load a repository file at its exact commit. Choose an on-device or OpenRouter model. Review prompts, run the roles, test a one-file unified diff against the loaded source, download it and independently run upstream tests. A clean application does not prove behavioral correctness. PR monitoring polls GitHub while the workbench is visible.
3. In Launch, select a real open issue. Use original art, choose text-only metadata, or provide existing public HTTPS metadata. Text-only mode uploads a single JSON file with name, symbol and description. It omits artwork, app branding and social fields. The on-chain split and issue reference are always public. Marketplaces may not index tokens without artwork. The permanent upload option uses two wallet messages and Arweave Turbo. Check upload credits and public content before approving. Existing metadata must support browser CORS and contain matching name, symbol, description, image and any social link.
4. The launch flow checks the Solana mainnet genesis hash, payer and minimum balance before uploads. Artwork is limited to 1 MB on input and optimized to at most 96 KiB on device. An external metadata URL is read-only, so it must already include any milestone content you want published. The browser resolves 1–8 individual GitHub numeric IDs. The developer pool is 8,000 basis points, divided evenly with remainders allocated in entry order. The remaining 2,000 go to the Pump GitHub account for @cianmanrun (ID 301593180). Creating a coin does not establish endorsement. No rewards are guaranteed.
5. A user-controlled injected wallet approves any lookup table setup separately. For large recipient lists, a separate transaction may first open missing Pump rewards accounts. Each step displays the simulated debit before signing. This costs rent even if the final launch is cancelled. The final transaction combines Pump CreateV2, the fee configuration, permanent shares, optional zero-slippage SOL first buy and TDZ1 index memo. The mint key exists only in memory. The client simulates the exact transaction, decodes the returned sharing configuration and checks message bytes after signing. No wallet secrets are accepted.
6. Launch history lists submitted signatures on this device and verifies finalized public transactions independently. Never retry a pending submission before checking Solscan. The index pages through 20 signatures at a time. A matching public memo alone is insufficient. A protocol-compatible transaction can be independently assembled outside this UI. The declared GitHub reference is not an endorsement.
7. Check and distribute accrued creator fees from a verified receipt. The caller pays network fees, while Pump enforces destinations. Identity verification and withdrawals remain with Pump. Account balances above rent are global and cannot establish revenue from any one project. Trending uses Dexscreener volume for eligible SOL or USDC pools. Outreach verifies recipients and opens the user's mail client without background sending.

Run `python tools/guards.py` to exercise temporary signing keys and transport failures with the browser offline. This never submits an upload or a mainnet transaction. Unsigned mainnet checks do not establish live execution, indexing, fee accrual or withdrawal.

## Operations

The site runs on GitHub Pages with Solana mainnet RPC failover. Public RPC, GitHub, Arweave and market providers can limit requests. Use a separate, low-balance wallet and inspect all transaction details. Browser data is neither encrypted nor account-specific. Keep secrets out of public records. Never clear pending receipts without saving them first. Automated trading and unattended AI commits are not enabled.

The Refresh directory workflow refreshes public activity at 04:23 and 16:23 UTC, retaining prior records on incomplete responses. To list a project, run the workflow with a listing number, review the snapshot and independently verify the Zcash connection. Rerun with that number and its exact reviewed updated_at value. A change to the request invalidates that approval. Publication requires repository write and Pages build permissions.

Rebuild chain and local patch tools with `npm ci` followed by `npm run build:chain`. Run `python tools/product_flow.py` for user-flow checks and `python tools/chain_smoke.py` for unsigned mainnet simulations using an existing public account solely as a simulation balance. These scripts never broadcast a transaction or upload artwork. A simulation cannot validate a future wallet popup, third-party upload, finalization or withdrawal.

## Development

Use Python 3.10+ from the repository root. The published frontend has no runtime package installation step.

```sh
python tools/build.py
python -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/. Use `frontend/` as the JS source. The build concatenates modules in order, assembles the approved directory and writes HTML entry points. Asset paths work in a subdirectory. The legacy GitHub snapshot is not used for directory data.

To collect a new sample, authenticate the GitHub CLI locally with access to public repositories and run `python tools/catalog.py` then `python tools/activity.py` and `python tools/previews.py`, followed by `python tools/build.py`. Inspect the diff for removed repositories and unexpected API failures. Check timestamps and scope before committing. GitHub issues, comments and external URLs are untrusted user content. Review listings before publication.

For QA, install Playwright for Python and Chrome. Run `python tools/check.py` for the page matrix and `python tools/flows.py` for read-only browser checks. Append `--live` to test the deployed GitHub Pages URL. These checks never submit a listing, create a coin or connect a real account.

## Developer intake

The List your project form validates public GitHub metadata and opens a prefilled issue. The user must submit it on GitHub. An issue number in the source project is optional. A Todozzy issue is a request for review, not approval.

1. Inspect the ticket, author, repository, permission to publish and Zcash relevance. Reject spam, unsupported affiliation claims and sensitive information. Use `python tools/review.py NUMBER` to inspect the parsed data and current revision.
2. Once approved, run `python tools/review.py NUMBER --approved-revision TIMESTAMP` with the exact revision from the preview. This changes only the local reviewed record and cached preview. A matching individual GitHub owner ID is required for an automatic maintainer badge. Organization submissions default to community status.
3. Run `python tools/build.py`, review the diff, test and publish normally. Submissions without upstream issues link to their Todozzy ticket. A subsequent edit to a public ticket does not change the approved snapshot. Withdrawals require removing the record and any obsolete generated route before republishing.

## Deployment and records

The Pages source is the root of `main`. Commit generated HTML and `assets/site.js` alongside source changes. Set the official X profile in `data/config.json`. Updates to this file require a Pages deployment.

### Publish an official Solana mint without redeploying Pages

The only source of the official address is `mint.json` on the independent `runtime` branch of `cianmanrun/Todozzy`. Repository write access is required. Use Python 3.10+ and GitHub CLI authenticated for that repository. No credential or wallet key is used by the frontend. Confirm the exact mint before publishing. The CLI validates the address format only, not token identity or ownership.

- `python tools/publish_ca.py show` reads the current record.
- `python tools/publish_ca.py set <MINT>` updates the record with a fast-forward Git push against the latest runtime commit. The full address is public and remains in Git history.
- `python tools/publish_ca.py clear` restores TBA.
- `python tools/publish_ca.py ping` republishes the same value with a fresh revision to test delivery. Only use `init` when provisioning a brand new runtime branch.
- `python tools/check_ca.py` checks desktop and mobile handling in Chrome with Playwright and intercepted records. It never writes to GitHub.

Visible pages listen for revision hints from ntfy.sh. Hints never provide an address. The revision is used to fetch a versioned file from the fixed runtime branch to avoid stale cache entries. The page also checks the public GitHub Contents API, validates a 32-byte address or null, and ignores older revisions. It also checks the runtime branch via raw.githubusercontent.com every 30 seconds and rechecks when the tab returns or the network reconnects. Quotas, network latency and caches can delay updates. A failed read preserves the last good value in that tab. A fresh tab starts at TBA until the first verified source read. Never publish a test token on the production branch.

Logos and artwork represent Todozzy. GitHub avatars and archived media belong to their respective owners. Bricolage Grotesque, DM Sans and Caveat are bundled under their accompanying OFL licenses. Lucide icons are distributed with `assets/lucide-license.txt`. Listed repositories do not imply participation or endorsement.


## Homepage mascot

The homepage loads a transparent poster followed by an interactive, locally bundled Three.js model. All geometry, materials and pointer motion are in `frontend/mascot.js`. The generated crayon surface is in `assets/crayon.webp`. The model pauses outside the viewport. Reduced motion disables tracking and blinking. Browsers with data saving enabled or no WebGL 2 retain the poster.

To update the model, run `npm ci` and `npm run build:mascot`, then `python tools/build.py`. Use `python tools/mascot_check.py --poster` to regenerate the poster from the scene. Run `python tools/mascot_check.py` to verify pointer and touch responses, reduced motion and fallback in Chrome. Commit the generated bundle and poster with the source. GitHub Pages needs no Node runtime.

## AI workbench

The homepage describes all five stages, includes the searchable project directory and lets visitors calculate the proposed fee split. The [GitHub showcase](https://todozzy.fun/showcase/) is a separate view of repositories and recent commits.

The [full guide](https://todozzy.fun/how-it-works/#example) walks through the proposed fix for [Zcash Grant System #503](https://github.com/ZcashFoundation/zcash-grant-system/issues/503). The downloadable patch belongs to this review exercise. It has not been submitted upstream. Reproduce the six targeted URL checks and verify patch application without installing upstream dependencies or changing the checkout.

```sh
git clone https://github.com/ZcashFoundation/zcash-grant-system.git ../grant-source
python tools/check_pilot.py ../grant-source
python tools/bench_flow.py
```

The browser test uses Playwright, Chrome and a public GitHub PR. Anonymous GitHub rate limits apply. The UI independently replays the input/output cases in JavaScript. Neither check runs the full grant application.

Open /workbench/ or select a task on a project. Set role defaults in /agents/ or change them directly in the workbench. Connect via [OpenRouter PKCE](https://openrouter.ai/docs/guides/overview/auth/oauth) or a dedicated OpenRouter inference key with a low limit. Only the current page holds credentials. This app never asks for an OpenAI, Anthropic, Google, DeepSeek or Alibaba account key. Do not enter secrets in the task text. A disconnected provider key remains valid until expiry or revocation at OpenRouter.

Cloud Auto maps Scout to Gemini, Builder to Claude, Reviewer to GPT and Steward to DeepSeek. The menu also supports Qwen and OpenRouter's free router. Check the resolved model before approving. Without a connected account Auto prefers the browser model when supported. Explicit choices never fall back to other paid models. For a team run, each role gets the original context plus up to 6,000 characters of the preceding reply. Inspect prompts before sending. Drafts include model and usage when returned by the provider. A stop or a network interruption cannot undo charges for work already submitted. The workbench never commits or executes generated text.

Run `python tools/model_flow.py` for isolated provider and authorization tests, and `node tools/test_sponsor.mjs` for the optional project gateway. These tests use test responses without spending credits. [Project sponsorship](sponsor/README.md) is disabled by default.

Local inference. On devices with the [browser Prompt API](https://developer.chrome.com/docs/ai/prompt-api), a role can generate an English draft after a user action. The browser may need to download a model. Other browsers can export prompts and import external drafts. Inspect all text before sharing it with an assistant. Treat suggested changes as untrusted. Never include credentials or private code.

Inspect a PR to see the first 30 files and up to 100 check runs for the head commit. Changes from GitHub can be passed to Reviewer as a text excerpt. Watching is opt-in every five minutes while the workbench tab is visible and ends on navigation. The last five differing PR summaries and per-role drafts are local to the selected issue. Export includes those drafts. Clear them individually or through the privacy controls. Only humans submit changes and upstream maintainers control acceptance.


## Verification and limits

Run `python tools/check.py --live` for all published routes. Run `tools/flows.py`, `tools/product_flow.py` and `tools/bench_flow.py` with Python and optionally `--live --gh` to exercise published browser flows with authenticated, read-only public GitHub lookups through the local GitHub CLI. This opt-in QA adapter never passes a CLI credential to the site. Normal visitors use the anonymous API. Directory checks retain dated snapshots when rate limited. Live identity and issue checks for launches fail closed.

Issue watch polls up to four visible tickets every five minutes while active. It stops on a failed poll. Personal watches, patch text and saved rooms are browser-specific. Repository directory and activity refreshes run separately in GitHub Actions. The website cannot sign for a visitor, submit a GitHub pull request on its own or send an email without the visitor's mail client.

The dependency lock includes transitive advisories in the Solana and storage SDK trees. Check `npm audit --omit=dev` before a release, distinguish native Node paths from browser artifacts and retest both transaction simulation and upload signing when changing these SDKs. Do not use automatic major-version downgrades as a substitute for testing.
