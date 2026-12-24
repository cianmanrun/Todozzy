const navDocs = [
  ["start", "Getting started"],
  ["discovery", "Project selection"],
  ["roles", "AI team"],
  ["missions", "Community missions"],
  ["fees", "Project coin fees"],
  ["treasury", "Todozzy treasury"],
  ["launch", "Launching on Solana"],
  ["outreach", "Developer invitations"],
  ["verify", "Verification"],
  ["privacy", "Privacy & risk"],
  ["questions", "FAQ"],
];
function documentation() {
  const doc = (id, title, body) =>
    `<section class="panel article" id="${id}">${label("Chapter " + String(navDocs.findIndex((n) => n[0] === id) + 1).padStart(2, "0"))}<h2>${title}</h2>${body}</section>`;
  return (
    intro(
      "Todozzy guide",
      "From a GitHub issue to a release.",
      "How a community coin can help fund open-source Zcash development, who controls the work and how to check the result.",
      cta("explore", "Choose a project") +
        cta("work", "Check work", "git-pull-request", "cream"),
    ) +
    wrap(`<div class="columns docs"><aside class="stick">${panel("Contents", '<div class="toc">' + navDocs.map(([id, title]) => `<a href="#${id}">${title}</a>`).join("") + "</div>")}</aside><div>
 ${doc(
   "start",
   "What Todozzy does",
   `<p>A wallet might have trouble syncing after a long time offline. A contributor can document the bug, write a regression test and offer a fix. A community can choose that issue as the first purpose of a Solana coin.</p>
 <p>The project stays in its original GitHub repository. Its maintainers set the direction and decide whether to accept a change. Anyone can help directly, without buying or creating a coin.</p>
 <div class="note"><b>Available in this edition</b><br>Explore GitHub snapshots, inspect an AI-assisted patch in ${a("workbench", "AI workbench", "inline")}, choose cloud or on-device models for four roles, review GitHub checks, plan a launch and export a brief. Launch with Pump on Solana and verify the 80/20 allocation. Only the connected wallet can approve a launch. Trading and email are never initiated in the background.</div>
 <p>Start with ${a("explore", "the directory")}, open an issue and check the discussion. A useful first milestone should fit into one reviewable pull request.</p>`,
 )}
 ${doc(
   "discovery",
   "How projects get listed",
   `<p>The directory covers wallets, node infrastructure, development tools and research. It includes established repositories with open work as well as early projects. Stars are a discovery aid, never a measure of safety or developer consent.</p>
 <p>The directory refresh runs twice daily at 04:23 and 16:23 UTC. Project pages also support live GitHub checks. It skips forks, archived repositories and empty codebases. It separates pull requests from issues and keeps up to eight unlocked issues per repository from a recent activity sample. Counts describe the sample, not every open issue. The sample was last collected on ${day(catalog.checked)} UTC.</p>
 <p>Featured projects are editorial selections. Check the current state on GitHub before working on an issue. A recent comment, existing pull request or milestone may change the scope.</p>
 <p>Developers can ${a("developers", "request a listing")} with a public repository and a description of the work. A linked issue and acceptance check are optional. Requests go to GitHub for manual review. A listing is separate from a launch.</p>`,
 )}
 ${doc(
   "roles",
   "Four roles, one task",
   `<p>Use these roles to divide responsibility in a project room. They form a brief that can be handed to a team or AI coding tool. In the AI workbench, load a public source file at its commit, run a role, then check a proposed single-file patch. A clean patch still needs upstream tests.</p>${roles.map(([role, text]) => `<h3>${role}</h3><p>${text}</p>`).join("")}
 <p>When reviewing a proposal, inspect the actual changes and test results. Ask permission before posting a draft pull request. An open draft can change or close without being merged. Only the original maintainers can accept the work.</p>${a("agents/research", "Prepare a research brief", "inline")}`,
 )}
 ${doc(
   "missions",
   "What happens after a merge?",
   `<p>Record the merged pull request and identify the next user need. For example, after a wallet improves its sync progress display, a follow-up task might cover the first sync after a network interruption.</p>
 <p>Explain how a reviewer can reproduce the problem, describe the expected behavior and list the tests that would establish success. Link the preceding pull request so reviewers can see what has already changed.</p><p>${a("rooms", "Project rooms")} keep personal notes and acceptance tests. A saved status is your own annotation. Use ${a("work", "the work tracker")} to verify the upstream result.</p>`,
 )}
 ${doc(
   "fees",
   "Where creator fees go",
   `<div class="splitbar"><div><b>80%</b>Developers</div><div><b>20%</b>AI costs</div></div>
 <p>Todozzy locks a fixed split of each project coin’s creator fees. The split never applies to all trading volume, the initial buy or the token supply.</p><h3>Developer share</h3><p>The launch divides 80% among the individual GitHub accounts you enter. It uses 10,000 basis points per whole and gives any rounding remainder to the first names in order. Verify eligibility, account ownership and the precise destinations before signing anything. A username is not a payment address.</p>
 <h3>AI and API costs</h3><p>The remaining 20% goes to the Pump GitHub rewards account for @cianmanrun (ID 301593180) to support AI operations. A fee allocation alone cannot prove that any of those tasks happened.</p>
 <label>Try an example · creator fees in SOL<input type="number" min="0" step="0.01" id="example" value="10"></label><div class="note" id="math"></div><p>Each launch keeps its own confirmed allocation. Exporting a brief does not reserve funds or guarantee future revenue. Fees may be zero.</p>`,
 )}
 ${doc("treasury", "The Todozzy token ($TODOZZY)", `<p><span id="officialAddress" aria-live="polite">The official contract address has not been announced.</span> The proposed treasury policy for the official token would divide its own creator rewards equally between agent operations and open-market purchases followed by a supply lock.</p><p>A lock restricts transfers for a specified term. It does not burn tokens. This policy would have no effect on the 80% project developer pool.</p><p>Activation would require a published mint, treasury addresses, schedule, cost and slippage limits, lock contract, lock period and unlock authority. No current buybacks, locks or price support are claimed.</p>`)}
 ${doc(
   "launch",
   "Before a wallet signs",
   `<p>Project coins launch on Solana mainnet paired with SOL. Research and planning need no wallet. A wallet connection only shares a public account. Signing and sending a transaction are separate decisions.</p>
 <ol><li>Inspect the exact GitHub repository, issue and public mission. Verify that the project name and artwork can be used.</li><li>Review every recipient and the full creator-fee split. Require a fresh route check before an actual launch.</li><li>Review your first buy, the expected token amount, network fees, any priority fee and Solana account rent. The buy limit is separate from account setup costs.</li><li>A large launch may require setup for Pump reward accounts or a Solana address lookup table. Review each step separately. Account creation can cost rent even if a later launch is abandoned.</li><li>Require coin creation, final fee routing and the chosen buy to succeed together. Stop if a transaction does not match what you reviewed.</li><li>Check a finalized on-chain receipt and the mint before sharing any coin.</li></ol><p>${a("launch", "Launch studio")} can export an unsigned plan or request wallet approval. Uploaded images and metadata are public on Arweave. The GitHub account @cianmanrun receives the AI allocation via Pump. Verify the account and amount at each step. Before signing, Todozzy checks the transaction against Solana mainnet. This check spends no SOL. After approval, track the signature in Launch history.</p>`,
 )}
 ${doc(
   "outreach",
   "An invitation, not an endorsement",
   `<p>Use Developer emails to check a finalized receipt and prepare an invitation for a verified recipient. An invitation should name the source repository, exact mint, mission, developer share and a way to inspect the route through Pump. It should ask for corrections and include a clear opt-out.</p>
 <p>Use a public business contact supplied by the developer. Never guess an address, publish personal contact information or send automated social messages. Limit introductions to one per developer per day and one per developer and project per 30 days. Do not retry an uncertain delivery automatically.</p>
 <p>You review and send invitations in your own email app. Todozzy does not automatically deliver email or track opens. See ${a("outreach", "developer emails")} for public records.</p>`,
 )}
 ${doc("verify", "Verify three separate records", `<h3>Work</h3><p>Inspect the source repository, issue, pull request, test logs and merge commit. Look for the change in a release if you need proof that it shipped.</p><h3>Allocation</h3><p>Compare the exact mint, fee accounts and percentages in the confirmed transaction with the published plan. A ticker alone cannot identify a coin.</p><h3>Receipt</h3><p>Use the account owner’s official claim process to check available rewards. A fee route shows an intended destination. Only a separate finalized payout proves funds moved. No developer needs to promote or buy a coin to inspect it.</p>${cta("claim", "Look up a GitHub account")}`)}
 ${doc(
   "privacy",
   "Privacy and risk",
   `<p>Public Solana transactions can associate a wallet with activity. Neither the directory nor a Solana coin inherits Zcash shielded-payment privacy. Todozzy does not currently convert rewards into ZEC.</p>
 <p>Cloud runs send your approved prompt, including any supplied code, to OpenRouter and the selected model provider. Each role can use a different model. Running the team passes earlier drafts to subsequent roles. Cloud usage is billed to the connected account unless explicit sponsorship is active. On-device runs keep prompts in your browser.</p><p>OpenRouter access is held in page memory only. Leaving or reloading disconnects it. Revoke issued keys in OpenRouter settings. Use a limited key and only share public material.</p><p>Saved projects, drafts, artwork, notes and agent preferences use browser storage on this device. Other people using this profile may see them. Exports contain the fields you entered. Do not include wallet secrets or confidential code.</p><p>GitHub lookups contact GitHub directly. The official address comes from the Todozzy repository. A connection to ntfy.sh receives public update signals only. It does not receive your wallet address or drafts. Filing an issue publishes its content under your GitHub account. Read the destination before continuing.</p><p>Community tokens are speculative and can lose all value. They grant no ownership, governance or rights to the original software.</p><button class="btn cream" id="clear">Clear local Todozzy data</button>`,
 )}
 ${doc("questions", "Frequently asked questions", questions())}
 </div></div>`)
  );
}
const questions = () =>
  [
    [
      "Do I need a wallet to contribute?",
      "No. Choose an issue, check the contribution guide and join the discussion on GitHub.",
    ],
    [
      "Can multiple coins reference one project?",
      "Yes. Review the mint and funding route separately for each. The maintainer can choose whether to participate in any of them.",
    ],
    [
      "Does the team receive money when I save a plan?",
      "No. Only a real launch and subsequent eligible trading can produce creator fees.",
    ],
    [
      "Will an AI merge code on its own?",
      "No. The team can draft changes and review code in the workbench. Repository maintainers decide what gets merged.",
    ],
    [
      "Can I remove my listing?",
      "Open a correction request on the Todozzy repository and include a public way to confirm your link to the project. Never include account secrets.",
    ],
  ]
    .map((t) => faq(...t))
    .join("");
function funding() {
  const history = route === "launches",
    trend = route === "trending",
    draft = get("launch", null);
  const coins = config.coins.filter(
    (c) => c.confirmed === true && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(c.mint),
  );
  const count = new Set(coins.map((c) => c.repo)).size;
  $("#main").innerHTML =
    intro(
      "Community coins",
      history
        ? "Launch history."
        : trend
          ? "Trending coins."
          : "Coins with a purpose.",
      history
        ? "Find your wallet submissions, check a signature and inspect finalized launches."
        : trend
          ? "Rank confirmed project coins by observed trading volume over the chosen window."
          : "Open the linked GitHub issue, check the permanent fee split and inspect the Solana receipt for each launch.",
      cta("launch", "Launch studio", "rocket") +
        cta(
          trend ? "scope" : "trending",
          trend ? "All coins" : "Trending",
          "arrow-right",
          "cream",
        ),
    ) +
    wrap(`<div class="grid stats launchStats">${[
      ["Launches", coins.length],
      ["Repos", count],
      ["Developers", new Set(coins.flatMap(c=>c.recipients.slice(0,-1).map(r=>r.id))).size],
    ]
      .map(([n, v]) => `<div>${label(n)}<span class="money">${v}</span></div>`)
      .join("")}</div>
 ${history && draft ? panel("Saved on this device", `<div class="record"><div><h3>${esc(draft.name || "Untitled plan")}</h3>${esc(draft.repo)} · Unsigned draft</div>${cta("launch", "Resume")}</div>`) : ""}
 <div class="coinBar">
   <h2>${trend ? "Volume ranking" : "Public records"}</h2>
   <div class="coinSearch">${icon("search",17)}<input type="search" id="coinQuery" placeholder="Name, ticker, repo or mint" aria-label="Search loaded coins" autocomplete="off"></div>
   ${select("order",trend?["24h","1h","5m"]:["Newest","Oldest","Name A–Z"],"",trend?"Volume window":"Order")}
   <button id="refreshChain" class="square" title="Refresh records" aria-label="Refresh records">${icon("refresh-cw",17)}</button>
 </div>
 <div class="coinStatus"><span class="fine" role="status" id="chainStatus"></span><span class="fine" id="marketStatus"></span></div>
 <div id="coins" class="coinGrid"><p>Loading mainnet receipts…</p></div>
 <div class="coinPage"><div id="coinPager"></div><button class="btn cream" id="older" hidden>Load older receipts</button></div>${history ? '<div id="receiptTools"></div>' : ""}${trend ? panel("How rankings work", "<p>Only indexed project mints with positive measured USD volume qualify. The preferred market is the most active eligible SOL or USDC pool by 24-hour volume. Current measurements must be less than 90 seconds old. Unavailable values stay unranked.</p><p>Volume may include automated trading. A ranking is not an investment recommendation. Fully diluted value is never substituted for market cap.</p>") : homeFunding()}</div>`);
  let page=0,hasOlder=false;
  const draw = () => {
    const key = $("#order").value;
    const stats=[coins.length,new Set(coins.map(c=>c.repo)).size,new Set(coins.flatMap(c=>c.recipients.slice(0,-1).map(r=>r.id))).size];
    $$(".stats .money").forEach((el,i)=>el.textContent=stats[i]);
    const rows = trend
      ? coins
          .filter(
            (c) =>
              c.volume?.[key] > 0 &&
              Date.now() - Date.parse(c.observed) < 90000,
          )
          .sort((a, b) => b.volume[key] - a.volume[key])
      : [...coins].sort((a, b) =>
          key === "Name A–Z"
            ? a.name.localeCompare(b.name)
            : (key === "Newest" ? 1 : -1) * (b.slot-a.slot),
        );
    const term=$("#coinQuery").value.trim().toLowerCase().replace(/^\$/,"");
    const filtered=term?rows.filter(c=>[c.name,c.symbol,c.repo,c.mint,"#"+c.issue].some(v=>v.toLowerCase().includes(term))):rows;
    const pages=Math.ceil(filtered.length/12);
    page=Math.max(0,Math.min(page,pages-1));
    const visible=filtered.slice(page*12,page*12+12);
    const period=trend?key:"24h";
    const container=$("#coins");
    const opened=new Set($$("#coins .coinMore[aria-expanded=true]").map(btn=>btn.closest("article").dataset.mint));
    container.innerHTML=visible.map(c=>coinTile(c,period)).join("") ||
      (term?blank("No matches in loaded coins","Try another ticker, mint or repository.",'<button class="btn cream" id="clearCoinQuery">Clear search</button>'):
      blank(
        trend ? "No eligible markets for " + key : "No confirmed launches yet",
        trend ? "No fresh trading volume is available for this interval." : "New coins appear here after their Solana transactions are finalized.",
        cta("explore","Explore projects"),
      ));
    wireTiles(visible);
    for(const card of $$("#coins .coinTile"))if(opened.has(card.dataset.mint))card.querySelector(".coinMore").click();
    if($("#clearCoinQuery"))$("#clearCoinQuery").onclick=()=>{$("#coinQuery").value="";draw();$("#coinQuery").focus()};
    const pager=$("#coinPager");
    pager.innerHTML=pages>1?`<button class="square" aria-label="Previous page" ${page===0?"disabled":""}>${icon("chevron-left")}</button><span>Page ${page+1} of ${pages}</span><button class="square" aria-label="Next page" ${page>=pages-1?"disabled":""}>${icon("chevron-right")}</button>`:"";
    pager.querySelectorAll("button").forEach((btn,i)=>btn.onclick=()=>{page+=i?1:-1;draw();$(".coinBar").scrollIntoView({block:"start"});pager.querySelector("button:not(:disabled)")?.focus({preventScroll:true})});
    $("#older").hidden=!hasOlder||page<pages-1;
  };
  const queryChange=()=>{page=0;draw()};
  $("#order").onchange=queryChange;
  $("#coinQuery").oninput=queryChange;
  $("#coinQuery").disabled=$("#order").disabled=true;
  $$(".stats .money").forEach(el=>el.textContent="…");
  syncBoard(coins,(older,more,oldCount)=>{
    hasOlder=more;
    if(!older)page=0;
    else if(!trend&&!$("#coinQuery").value&&$("#order").value==="Newest")page=Math.floor(oldCount/12);
    $("#coinQuery").disabled=$("#order").disabled=false;
    draw();
  },draw);receiptTools();
}
const homeFunding = () =>
  `<div class="actions jump">${a("launches", "Launch history", "inline")}${a("claim", "Creator claims", "inline")}${a("docs#fees", "Fee policy", "inline")}</div>`;
function community() {
  if (["scope", "trending", "launches"].includes(route)) return funding();
  const main = $("#main");
  if (route === "docs") {
    main.innerHTML = documentation();
    const compute = () => {
      const v = $("#example").valueAsNumber;
      $("#math").textContent =
        Number.isFinite(v) && v >= 0
          ? "Example only · " +
            (v * 0.8).toFixed(3) +
            " SOL to developers and " +
            (v * 0.2).toFixed(3) +
            " SOL for AI."
          : "Enter a non-negative amount.";
    };
    $("#example").oninput = compute;
    compute();
    $("#clear").onclick = () => {
      dialog(
        "Clear this device?",
        '<p>This removes your saved projects, notes, plans and settings from this browser. Downloaded exports remain.</p><div class="actions"><button class="btn black" id="confirmClear">Clear data</button><button class="btn cream" data-close>Cancel</button></div>',
      );
      $("#confirmClear").onclick = () => {
        [
          "monitor",
          "watchLog",
          "receipts",
          "routing",
          "rooms",
          "launch",
          "agent",
          "stars",
          "search",
          "compact",
          "listing",
        ].forEach((k) => localStorage.removeItem("gitzec:" + k));
        $("#modal").close();
        try{for(const k of Object.keys(sessionStorage))if(k.startsWith("gitzec:public-read:"))sessionStorage.removeItem(k)}catch{}
        for (const k of Object.keys(localStorage))
          if (k.startsWith("gitzec:drafts.") || k.startsWith("gitzec:changes.") || k.startsWith("gitzec:lookup."))
            localStorage.removeItem(k);
        toast("Local Todozzy data removed");
      };
    };
    return;
  }
  if (route === "how-it-works") {
    main.innerHTML =
      intro(
        "Field guide",
        "How it works.",
        "A community picks a task. Developers decide what makes it into the project.",
        cta("docs", "Full documentation", "book-open"),
      ) +
      process() +
      pilotStory() +
      wrap(
        `<div class="duo guidePair">${panel("Meet the team", roles.map((v) => faq(...v)).join("")+a("workbench","Open workbench "+icon("arrow-up-right",16),"inline guideLink"))}${panel("Before you start", questions())}</div>`,
      ) +
      intro(
        "The fee split",
        "80% developers. 20% AI.",
        "Creator fees are shared only if a coin launches and generates fees. Project plans are unsigned and carry no promise of payment.",
        cta("docs#fees", "Try the fee calculator"),
      );
    bindStory();
    return;
  }
  if (route === "proposals") {
    const p = projects.find((p) => p.name === "zcash/zips");
    main.innerHTML =
      intro(
        "ZIP directory",
        "Zcash improvement proposals.",
        "Follow protocol discussions back to the source. An issue can suggest a change without being an accepted ZIP.",
        ext("https://zips.z.cash/", "Official ZIP index", "btn black"),
      ) +
      wrap(
        `<div class="columns">${panel("Open discussions", p.issues.map((i) => `<div class="record"><div>${ext(iLink(p, i), esc(i.title))}<p>Issue #${i.num} · ${day(i.updated)} · ${i.comments} comments</p></div>${cta(link("rooms", p, i.num), "Plan", "plus", "mini")}</div>`).join(""))}<aside>${panel("Read a proposal", "<p>Check the formal status, authors, dependencies and target network upgrade in the ZIP itself. An issue number is separate from a ZIP number.</p>" + ext("https://zips.z.cash/zip-0000", "Read the ZIP process")) + panel("Help with implementation", "<p>Find a concrete task in a wallet, node or testing repository. Agree on what can be reviewed and tested.</p>" + cta("explore", "Find a task"))}</aside></div>`,
      );
    return;
  }
  if (route === "claim") {
    main.innerHTML =
      intro(
        "For GitHub developers",
        "Found your work here?",
        "Check the Todozzy directory for confirmed creator-fee routes naming an individual GitHub account.",
      ) +
      wrap(
        `<div class="columns">${panel("Find my routes", `<form id="form">${input("handle", "GitHub username", "@username", "", "required")}<button class="btn black">${icon("search")} Search records</button><div aria-live="polite" id="routes"></div></form>`)}<aside>${panel("What can I claim?", "<p>A verified allocation identifies a Pump rewards account. Distribution and withdrawal are separate steps. Revenue depends on actual trading. A verified route and a completed payout are separate records.</p><p>Use Pump’s own identity checks for eligible rewards. Todozzy never asks for a wallet private key or recovery phrase.</p>" + ext("https://pump.fun/rewards", "Open Pump Rewards")) + panel("Independent by default", "<p>You can inspect a project without buying, promoting or endorsing its token.</p>" + a("docs#verify", "Verification guide", "inline"))}</aside></div>`,
      );
    $("#form").onsubmit=findClaims;
    return;
  }
  if (route === "outreach") {
    main.innerHTML =
      intro(
        "Developer outreach",
        "Follow each invitation.",
        "Verify a developer’s allocation and draft an invitation. You control whether to send it.",
        cta("developers", "Request support") +
          cta("claim", "Creator claims", "search", "cream"),
      ) +
      wrap(
        `<div class="columns"><div><div id="invitation"></div>${config.outreach.map((r) => panel(esc(r.repo), esc(r.status) + " · " + day(r.date))).join("") || blank("No recorded invitations", "No published delivery receipts yet. A draft or a developer listing cannot trigger an email.")}</div><aside>${panel("Delivery guide", faq("When is a developer contacted?", "Only after verification of the launch and fee route. The intended contact is a public business address.") + faq("What does sent mean?", "The mail service accepted a message. It does not establish a reply or endorsement.") + faq("What if no contact is listed?", "The invitation is skipped. Addresses are never guessed.")) + panel("Contact preferences", ext("https://github.com/cianmanrun/Todozzy/issues/new", "Request a listing correction") + '<p class="fine">Public issue tracker. Do not include private contact information.</p>')}</aside></div>`,
      );
    invitation();
  }
}
