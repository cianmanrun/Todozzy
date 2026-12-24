# Todozzy

Todozzy is an independent frontend for exploring Zcash repositories, preparing community funding plans and verifying the status of public GitHub work. [Visit Todozzy](https://cianmanrun.github.io/gitzec/).

## What the browser does

- Browse the checked-in directory, sort, bookmark, search issue titles and open project rooms.
- Inspect public issues, contributors and pull requests via GitHub's read-only API. Anonymous rate limits apply.
- Configure a research policy, review the four roles and export briefs. Filtering is local and deterministic.
- Prepare a coin proposal with artwork, a testable milestone, developer recipients, an 80/20 fee preview and an optional SOL first buy. Connection requests use installed Solana wallet providers. The site never requests transaction or message signatures.
- Validate a public issue and prepare a public listing request for human submission on GitHub.
- Review ZIP discussions, the fee calculator, launch history, creator routes and outreach records.

## Scope

This is a static Pages build. With approval it can call OpenRouter using a visitor's own credits. It does not host an autonomous agent, create tokens, trade, verify recipient ownership, distribute money, email developers or write to external repositories. A planning document is not a transaction. The public records start empty. Do not populate them with sample launches. The separate official-token treasury policy is a proposal. The live directory contains Zcash projects only. The previous generic directory remains in Git history.

Bookmarks, drafts and personal rooms use browser local storage, scoped by key (not encrypted or wallet-specific). Do not put secrets there. Disconnecting a wallet does not clear browser data. Clear it under Docs → Privacy & risk.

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

The Pages source is the root of `main`. Commit generated HTML and `assets/site.js` alongside source changes. Set `ca` and `x` in `data/config.json` only after confirming the exact mint and official profile. The site reads this file on page load. The CA accepts a Solana public address and X expects an HTTPS x.com profile. Blank values preserve the placeholders. A repository change requires Pages publication.

Logos and artwork represent Todozzy. GitHub avatars and archived media belong to their respective owners. Bricolage Grotesque, DM Sans and Caveat are bundled under their accompanying OFL licenses. Lucide icons are distributed with `assets/lucide-license.txt`. Listed repositories do not imply participation or endorsement.


## Homepage mascot

The homepage loads a transparent poster followed by an interactive, locally bundled Three.js model. All geometry, materials and pointer motion are in `frontend/mascot.js`. The generated crayon surface is in `assets/crayon.webp`. The model pauses outside the viewport. Reduced motion disables tracking and blinking. Browsers with data saving enabled or no WebGL 2 retain the poster.

To update the model, run `npm ci` and `npm run build:mascot`, then `python tools/build.py`. Use `python tools/mascot_check.py --poster` to regenerate the poster from the scene. Run `python tools/mascot_check.py` to verify pointer and touch responses, reduced motion and fallback in Chrome. Commit the generated bundle and poster with the source. GitHub Pages needs no Node runtime.

## AI workbench

The homepage describes all five stages, includes the searchable project directory and lets visitors calculate the proposed fee split. The [GitHub showcase](https://cianmanrun.github.io/gitzec/showcase/) is a separate view of repositories and recent commits.

The [full guide](https://cianmanrun.github.io/gitzec/how-it-works/#example) walks through the proposed fix for [Zcash Grant System #503](https://github.com/ZcashFoundation/zcash-grant-system/issues/503). The downloadable patch belongs to this review exercise. It has not been submitted upstream. Reproduce the six targeted URL checks and verify patch application without installing upstream dependencies or changing the checkout.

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
