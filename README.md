# GitZec

GitZec is an independent frontend for exploring Zcash repositories, preparing community funding plans and verifying the status of public GitHub work. [Visit GitZec](https://cianmanrun.github.io/gitzec/).

## What the browser does

- Browse the checked-in directory, sort, bookmark, search issue titles and open project rooms.
- Inspect public issues, contributors and pull requests via GitHub's read-only API. Anonymous rate limits apply.
- Configure a research policy, review the four roles and export briefs. Filtering is local and deterministic.
- Prepare a coin proposal with artwork, a testable milestone, developer recipients, an 80/20 fee preview and an optional SOL first buy. Connection requests use installed Solana wallet providers. The site never requests transaction or message signatures.
- Validate a public issue and prepare a public listing request for human submission on GitHub.
- Review ZIP discussions, the fee calculator, launch history, creator routes and outreach records.

## Scope

This is a static Pages build. It does not run hosted models, create tokens, trade, verify recipient ownership, distribute money, email developers or write to external repositories. A planning document is not a transaction. The public records start empty. Do not populate them with sample launches. The separate official-token treasury policy is a proposal. The original generic directory is retained under `archive/` and original project URLs.

Bookmarks, drafts and personal rooms use browser local storage, scoped by key (not encrypted or wallet-specific). Do not put secrets there. Disconnecting a wallet does not clear browser data. Clear it under Docs → Privacy & risk.

## Development

Use Python 3.10+ from the repository root. The published frontend has no runtime package installation step.

```sh
python tools/build.py
python -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/. Use `frontend/` as the JS source. The build concatenates modules in order, assembles the directory archive and writes HTML entry points. Asset paths work in a subdirectory. The previous compiled client is preserved in the repository for reference and is not loaded by the new pages.

To collect a new sample, authenticate the GitHub CLI locally with access to public repositories and run `python tools/catalog.py` followed by `python tools/build.py`. Inspect the diff for removed repositories and unexpected API failures. Check timestamps and scope before committing. GitHub issues, comments and external URLs are untrusted user content. Review listings before publication.

For QA, install Playwright for Python and Chrome. Run `python tools/check.py` for the page matrix and `python tools/flows.py` for read-only browser checks. Append `--live` to test the deployed GitHub Pages URL. These checks never submit a listing, create a coin or connect a real account.

## Deployment and records

The Pages source is the root of `main`. Commit generated HTML and `assets/site.js` alongside source changes. Set `ca` and `x` in `data/config.json` only after confirming the exact mint and official profile. The site reads this file on page load. The CA accepts a Solana public address and X expects an HTTPS x.com profile. Blank values preserve the placeholders. A repository change requires Pages publication.

Logos and artwork represent GitZec. GitHub avatars and archived media belong to their respective owners. Bricolage Grotesque, DM Sans and Caveat are bundled under their accompanying OFL licenses. Lucide icons are distributed with `assets/lucide-license.txt`. Listed repositories do not imply participation or endorsement.
