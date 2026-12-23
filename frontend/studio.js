function projectFields(repo, issue) {
  const p = projects.find((p) => p.name === repo);
  return `<label>GitHub repository<select name="repo" id="repo" required><option value="">Select a repository</option>${projects.map((x) => `<option ${p === x ? "selected" : ""}>${x.name}</option>`).join("")}</select></label><label>Open issue<select id="issue" name="issue" required>${issueOptions(p, issue)}</select></label><div id="repoRef"></div>`;
}
const issueOptions = (p, id) =>
  p
    ? p.issues
        .map(
          (i) =>
            `<option value="${i.num}" ${String(id) === String(i.num) ? "selected" : ""}>#${i.num} · ${esc(i.title)}</option>`,
        )
        .join("")
    : '<option value="">Choose a repository first</option>';
function current() {
  const p = projects.find((p) => p.name === $("#repo")?.value);
  return [p, p && pick(p, $("#issue").value)];
}
function bindProject(fn) {
  function sync(changed) {
    const [p, i] = current();
    $("#repoRef").innerHTML = p
      ? `<div class="row">${a(detail(p), repoID(p))} ${ext(iLink(p, i), "Issue #" + i.num)}</div>`
      : "";
    fn(p, i, changed);
  }
  $("#repo").onchange = () => {
    $("#issue").innerHTML = issueOptions(current()[0]);
    sync(true);
  };
  $("#issue").onchange = () => sync(true);
  sync(false);
}
const validRepo = /^[\w.-]+\/[\w.-]+$/;
const login = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
const verifiedURL = (s) => /^https:\/\/[^\s]+$/i.test(s);
const getForm = () => Object.fromEntries(new FormData($("#form")));
function recipients(raw) {
  const users = [
    ...new Set(
      raw
        .toLowerCase()
        .split(/[,\s]+/)
        .map((v) => v.replace(/^@/, ""))
        .filter(Boolean),
    ),
  ];
  if (
    !users.length ||
    users.length > 8 ||
    users.some((u) => !login.test(u) || u.includes("--"))
  )
    return [];
  return users.map((user, i) => ({
    user,
    bps: Math.floor(8000 / users.length) + (i < 8000 % users.length ? 1 : 0),
  }));
}
const allocation = (users) =>
  users
    .map(
      (u) =>
        `<div class="record">${ext("https://github.com/" + u.user, "@" + u.user)}<strong>${(u.bps / 100).toFixed(2)}%</strong></div>`,
    )
    .join("") +
  '<div class="record"><strong>GitZec AI costs</strong><strong>20%</strong></div>';
function launch() {
  const draft = get("launch", {}),
    d = params.has("repo") && draft.repo !== params.get("repo") ? {} : draft;
  let art = /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(d.art)
    ? d.art
    : "";
  $("#main").innerHTML =
    intro(
      "Solana · Launch studio",
      "Launch a coin.",
      "Build a plan around one open issue. Choose the people you want to support and review every share.",
    ) +
    wrap(`<div class="columns"><form id="form">
 ${panel("01 · Choose the project", projectFields(params.get("repo") || d.repo, params.get("issue") || d.issue) + `<p>Missing a project? ${a("developers", "Suggest a public repository", "inline")}</p>`)}
 ${panel("02 · Set the first milestone", textArea("mission", "What should the team ship?", d.mission, 'required maxlength="750"') + input("test", "How will you check it?", "A repeatable test or a working example", d.test, 'required maxlength="300"') + '<p id="roomLink"></p>')}
 ${panel("03 · Plan creator fees", "<p>80% goes to individual developers and 20% supports project AI costs. This planner splits the developer pool evenly, down to a basis point.</p>" + input("users", "GitHub usernames", "Separate up to 8 users with commas", d.users, "required") + '<p id="people"></p><div id="shares"></div><small>Check each person’s contributions. A username alone does not prove identity or eligibility. Never assume endorsement.</small>')}
 ${panel("04 · Shape the token", `<div class="duo">${input("name", "Token name", "Name", d.name, 'required maxlength="32"')}${input("ticker", "Ticker", "SYMBOL", d.ticker, 'required pattern="[A-Za-z0-9]{1,10}" maxlength="10"')}</div>${textArea("description", "Description", d.description, 'required maxlength="500"')}${input("social", "Token website or X · optional", "https://", d.social, 'type="url"')}<label>Token artwork · PNG, JPEG or WebP<input type="file" id="art" accept="image/png,image/jpeg,image/webp"></label><small>Use an image you own or have permission to use. Maximum 1 MB.</small><div id="artStatus"></div>`)}
 ${panel("05 · Developer buy", input("buy", "First buy in SOL", "0", d.buy || "0", 'required type="number" min="0" max="1000000" step="0.000000001"') + "<p>Zero is allowed. A first buy would go to the connected wallet. Keep room for account setup, network fees and rent. A live transaction quote is required before signing.</p>")}
 ${panel("06 · Review the plan", `<p class="note">Planning only. This site can export a launch brief. Pump creation, account checks, locked fee routing and signing require a connected execution service.</p><label><input id="pledge" type="checkbox" required>I understand that a community coin does not imply developer approval or ownership of the repository.</label><div class="actions"><button class="btn black">Review allocation ${icon("arrow-right")}</button><button type="button" class="btn cream" id="save">${icon("save")} Save draft</button></div><p class="fine" id="saved"></p>`)}
 </form><aside class="stick"><div class="panel"><div aria-live="polite" id="preview"></div>${a("docs#fees", "How the split works " + icon("arrow-right", 15), "inline")}</div><p class="fine">Launch planning only. No on-chain execution is connected.</p><p class="fine">Only the draft is saved on this device. Preparing a plan never requests a wallet signature.</p></aside></div>`);
  const preview = () => {
    const d = getForm(),
      users = recipients(d.users);
    $("#shares").innerHTML = users.length
      ? allocation(users)
      : "<small>Enter individual GitHub usernames to preview shares.</small>";
    $("#preview").innerHTML =
      `<div class="portrait">${art ? `<img src="${esc(art)}" alt="Token artwork">` : icon("coins", 60)}<h3>${esc(d.name || "Token preview")}</h3><strong>$${esc(d.ticker.toUpperCase() || "TICKER")}</strong></div>${label("Launch brief")}<p class="break">${esc(d.repo || "Choose a repository")} ${d.issue ? "#" + esc(d.issue) : ""}</p><p>${esc(d.mission || "Define your first milestone.")}</p><div class="record">Developer buy <b>${esc(d.buy || "0")} SOL</b></div><div class="record">Developer pool <b>80%</b></div><div class="record">AI costs <b>20%</b></div>`;
  };
  bindProject((p, i, changed) => {
    if (
      changed ||
      !d.mission ||
      (params.has("issue") && String(i?.num) !== d.issue)
    )
      $("#mission").value = i?.title || "";
    if (changed) $("#users").value = "";
    if (i) {
      const room = get("rooms", {})[p.name + "#" + i.num];
      if (room && (changed || !d.mission)) {
        $("#mission").value = room.task;
        $("#test").value = room.proof || "";
      } else if (changed) $("#test").value = "";
    }
    $("#people").innerHTML = p
      ? '<button type="button" class="inline" id="suggest">Check contributors ' +
        icon("users") +
        "</button> &middot; " +
        ext(gh(p) + "/graphs/contributors", "GitHub history") +
        '<div id="suggestions"></div>'
      : "";
    if (p)
      $("#suggest").onclick = async () => {
        const el = $("#suggestions");
        el.textContent = "Reading GitHub...";
        try {
          const list = (
            await github(p.name + "/contributors?per_page=12")
          ).filter((c) => c.type === "User" && login.test(c.login));
          el.innerHTML =
            list
              .map(
                (c) =>
                  `<div class="record"><div>${ext(c.html_url, "@" + esc(c.login))}<br><small>${Number(c.contributions)} contributions</small></div><button class="btn mini" type="button" data-add="${esc(c.login)}">Add</button></div>`,
              )
              .join("") || "No individual contributors returned.";
          el.querySelectorAll("[data-add]").forEach(
            (b) =>
              (b.onclick = () => {
                const field = $("#users"),
                  users = recipients(field.value + "," + b.dataset.add);
                if (!users.length)
                  return toast("Check your entries. Maximum 8 handles.");
                field.value = users.map((u) => u.user).join(", ");
                preview();
                toast("Added @" + b.dataset.add);
              }),
          );
        } catch (e) {
          el.textContent = e.message;
        }
      };
    $("#roomLink").innerHTML = p
      ? a(
          link("rooms", p, i.num),
          "Open task room " + icon("arrow-right"),
          "inline",
        )
      : "";
    preview();
  });
  $("#ticker").oninput = (e) => (e.target.value = e.target.value.toUpperCase());
  $("#form").oninput = preview;
  $("#art").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 1048576) {
      e.target.value = "";
      return toast("Choose a PNG, JPEG or WebP under 1 MB.");
    }
    try {
      const img = await createImageBitmap(f);
      img.close();
    } catch {
      e.target.value = "";
      return toast("That artwork could not be decoded.");
    }
    const reader = new FileReader();
    reader.onload = () => {
      art = reader.result;
      preview();
      $("#artStatus").innerText = f.name;
    };
    reader.readAsDataURL(f);
  };
  $("#save").onclick = () => {
    save("launch", { ...getForm(), art });
    $("#saved").innerHTML =
      "Saved on this device. " + a("launches", "View launch history", "inline");
    toast("Draft saved");
  };
  $("#form").onsubmit = (e) => {
    e.preventDefault();
    const d = getForm(),
      users = recipients(d.users);
    if (!users.length) {
      $("#users").focus();
      return toast("Check usernames. Use 1–8 individual GitHub handles.");
    }
    if (!art) return toast("Add your token artwork first.");
    if (d.social && !verifiedURL(d.social)) return toast("Use an HTTPS link.");
    dialog(
      "Review your brief",
      `<p>${esc(d.name)} · $${esc(d.ticker)}<br>${esc(d.repo)} #${esc(d.issue)}</p><p>${esc(d.mission)}</p>${allocation(users)}<p>Developer buy limit: ${esc(d.buy)} SOL</p><p class="fine">Unverified recipients. No coin or transaction will be created.</p><button id="export" class="btn black">${icon("download")} Export launch brief</button>`,
    );
    $("#export").onclick = () => {
      download("gitzec-launch", {
        status: "unsigned plan",
        ...d,
        recipients: users,
        treasuryBps: 2000,
        art,
      });
      $("#modal").close();
    };
  };
}
const modes = ["Any focus", "Wallets", "Infrastructure", "Tools", "Research"];
function agents() {
  const research = route === "agents/research",
    d = get(research ? "search" : "agent", {}),
    p = projects.find((x) => x.name === params.get("repo")),
    i = p && pick(p, params.get("issue"));
  $("#main").innerHTML =
    intro(
      research ? "Research workspace" : "Agent studio",
      research ? "Find the next fix." : "Give your agent a job.",
      research
        ? "Filter actual GitHub issues, check the evidence and take a task into a project room."
        : "Design a research and launch policy. Check how your rules change the shortlist before you export it.",
      research
        ? cta("agents", "Agent settings", "settings-2")
        : cta("agents/research", "Research workspace", "search"),
    ) +
    wrap(`<div class="columns"><form id="form">${panel("01 · Research brief", input("agent", "Agent name", "My research agent", d.agent || "Zcash scout", 'required maxlength="60"') + input("task", "Search name, issue or label", "Try wallet, sync or test", p?.name ?? d.task) + `<div class="duo"><label>Category${select("group", modes, p?.group || d.group)}</label>${input("min", "Minimum stars", "0", d.min || "0", 'type="number" min="0"')}</div>${input("max", "Maximum stars · optional", "Any", d.max, 'type="number" min="0"')}${textArea("purpose", "Research objective", i?.title || d.purpose || "Find one small, reproducible issue with a clear acceptance test.")}<label>Preferred model provider for handoff${select("model", ["No preference", "OpenAI", "Anthropic", "Google", "Qwen", "DeepSeek", "Local model"], d.model)}</label><p class="fine">Matching uses text and GitHub metadata in this browser. Your provider choice is attached to the brief. No model is called here.</p>`)}
 ${
   !research
     ? panel(
         "02 · Launch policy",
         input(
           "budget",
           "Total budget · SOL",
           "0",
           d.budget || 0,
           'type="number" min="0" step="any" required',
         ) +
           input(
             "buy",
             "First buy per coin · SOL",
             "0",
             d.buy || 0,
             'type="number" min="0" step="any" required',
           ) +
           input(
             "count",
             "Maximum launches",
             "1",
             d.count || 1,
             'type="number" min="1" required',
           ) +
           '<p class="note">A budget is a planning value. It excludes execution fees and grants no trading rights.</p>',
       ) +
       panel(
         "03 · Exit rules",
         input(
           "targets",
           "Take-profit levels · gain %",
           "10, 25, 50",
           d.targets,
         ) +
           input(
             "loss",
             "Stop-loss · drop %",
             "Optional",
             d.loss,
             'type="number" min="0.01" max="100" step="any"',
           ) +
           textArea("sale", "Wallet-sale conditions", d.sale) +
           "<small>Enter up to five ascending targets. These notes do not place orders.</small>",
       )
     : ""
 }
 ${panel(research ? "02 · Save the shortlist" : "04 · Review & export", `<p class="note" id="rule"></p><p>Policies stay on this device. Automatic trading, background model execution and email delivery are offline.</p><div class="actions"><button class="btn black">Save settings</button><button class="btn cream" id="brief" type="submit">Export policy</button></div>`)}
 </form><aside>${panel("Matching projects", '<p id="total"></p><div id="matches"></div>')}</aside></div>`);
  function match() {
    const d = getForm(),
      q = d.task.toLowerCase().trim();
    const filtered = projects
      .filter(
        (p) =>
          (d.group === modes[0] || p.group === d.group) &&
          p.stars >= Number(d.min) &&
          (!d.max || p.stars <= Number(d.max)) &&
          [p.name, p.desc, ...p.issues.flatMap((i) => [i.title, ...i.labels])]
            .join(" ")
            .toLowerCase()
            .includes(q),
      )
      .sort((a, b) => b.stars - a.stars);
    $("#total").textContent = filtered.length + " projects · most stars first";
    $("#matches").innerHTML =
      filtered
        .map((p) => {
          const chosen =
            p.name === params.get("repo")
              ? i
              : p.issues.find((r) => r.title.toLowerCase().includes(q)) ||
                p.issues[0];
          return `<div class="record"><div>${a(detail(p), repoID(p))}<p>${esc(chosen.title)}</p>${a(link("rooms", p, chosen.num), "Open task room " + icon("arrow-right"), "inline")}</div></div>`;
        })
        .join("") || "<p>Try fewer filters or a shorter search.</p>";
    $("#rule").textContent = research
      ? "The exported brief includes links to matching repositories."
      : "First buys total " +
        Number((Number(d.buy) * Number(d.count)).toFixed(9)) +
        " SOL before fees.";
    return filtered.map((p) => gh(p));
  }
  $("#form").oninput = match;
  match();
  $("#form").onsubmit = (e) => {
    e.preventDefault();
    const d = getForm(),
      levels = d.targets?.trim() ? d.targets.split(",").map(Number) : [];
    if (d.max && Number(d.max) < Number(d.min))
      return toast("Maximum stars must be at least the minimum.");
    if (
      levels.length > 5 ||
      levels.some(
        (x, i) => !Number.isFinite(x) || x <= 0 || (i && x <= levels[i - 1]),
      )
    )
      return toast("Check the take-profit order and values.");
    if (Number(d.buy) * Number(d.count) > Number(d.budget) + 1e-10)
      return toast("Combined first buys exceed the budget.");
    save(research ? "search" : "agent", d);
    if (e.submitter.id === "brief")
      download("gitzec-agent", { ...d, projects: match(), mode: "plan only" });
    toast("Agent settings saved on this device");
  };
}
function rooms() {
  const repo = params.get("repo"),
    issue = params.get("issue"),
    all = get("rooms", {});
  $("#main").innerHTML =
    intro(
      "Project rooms",
      "One issue. One milestone.",
      "Organize your evidence, review notes and next action. Private notes stay in this browser.",
    ) +
    wrap(
      `<div class="columns"><form id="form">${panel("Workspace", projectFields(repo, issue) + `<div id="fields"></div>`)}</form><aside>${panel("Your rooms", `<div id="roomList"></div>`) + panel("Team handoff", `<p>Prepare the questions for each role. Export them with your notes for the AI service or team you use.</p>${roles.map(([title, text]) => faq(title, text)).join("")}`)}</aside></div>`,
    );
  const list = () =>
    ($("#roomList").innerHTML =
      Object.values(all)
        .reverse()
        .map(
          (r) =>
            `<div class="record">${a("rooms?repo=" + enc(r.repo) + "&issue=" + r.issue, esc(r.repo) + " #" + r.issue, "inline")}<small>${esc(r.status)}</small></div>`,
        )
        .join("") || "<p>No saved rooms on this device.</p>");
  list();
  bindProject((p, i) => {
    if (!p) {
      $("#fields").innerHTML = "<p>Choose an issue above to start a room.</p>";
      return;
    }
    const key = p.name + "#" + i.num,
      room = all[key] || {};
    $("#fields").innerHTML =
      `<p class="note">${esc(i.title)}</p>${textArea("task", "Milestone", room.task || i.title, "required")}${textArea("proof", "Acceptance test", room.proof)}${textArea("notes", "Discussion & review notes", room.notes)}${input("pr", "GitHub pull request", "https://github.com/owner/repo/pull/123", room.pr, 'type="url"')}<label>Personal status${select("status", ["Research", "In review", "Paused", "Completed locally"], room.status)}</label><div class="actions"><button class="btn black">Save room</button><button class="btn cream" type="button" id="export">Export handoff</button>${cta(link("launch", p, i.num), "Plan a coin", "rocket", "mini")}</div>${room.repo ? '<p><button type="button" class="inline" id="remove">Remove saved room</button></p>' : ""}`;
    $("#export").onclick = () =>
      download("gitzec-task", { ...getForm(), source: iLink(p, i), roles });
    if ($("#remove"))
      $("#remove").onclick = () => {
        delete all[key];
        save("rooms", all);
        location.assign(url("rooms"));
      };
  });
  $("#form").onsubmit = (e) => {
    e.preventDefault();
    const data = getForm();
    all[data.repo + "#" + data.issue] = data;
    save("rooms", all);
    list();
    toast("Room saved on this device");
  };
}
const roles = [
  [
    "Scout",
    "Link the exact issue. Check for existing fixes, related pull requests and maintainer comments.",
  ],
  [
    "Builder",
    "Identify the smallest change that addresses the issue. Include a test plan, dependencies and files affected.",
  ],
  [
    "Reviewer",
    "Check regressions, licensing and reproducibility. Record what you tested and where verification is still missing.",
  ],
  [
    "Steward",
    "Choose a single milestone and define what counts as done. Request review before submitting a draft pull request.",
  ],
];
async function github(path) {
  const r = await fetch("https://api.github.com/repos/" + path, {
    headers: { Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok)
    throw Error(
      r.status === 404
        ? "Public record not found. Check the address."
        : "GitHub is unavailable or rate limited. Try again later.",
    );
  return r.json();
}
function developers() {
  $("#main").innerHTML =
    intro(
      "Developer portal",
      "What do you need to ship?",
      "Suggest a public Zcash repository or ask for help on a specific issue. A listing request never creates a coin.",
    ) +
    wrap(
      `<div class="columns"><form id="form">${panel("Submit a project", input("projectUrl", "Public repository", "https://github.com/owner/repo", "", "required") + `<label>What kind of help?${select("help", ["Code contribution", "Testing", "Documentation", "Funding", "Design", "Review"])}</label>` + input("num", "Issue number", "Example: 42", "", 'type="number" min="1" required') + textArea("need", "What is missing?", "", 'required minlength="20" maxlength="950"') + input("check", "How can a contributor demonstrate success?", "Add a repeatable outcome", "", 'required maxlength="300"') + '<button class="btn black">Check GitHub & preview</button><div id="result" aria-live="polite"></div>')}</form><aside>${panel("Before you submit", "<p>Use a public, original repository with an open task. Explain the connection to Zcash. Include a public maintainer comment if requesting a verified listing.</p><p>GitZec can check the repository and issue. A project maintainer must confirm ownership separately.</p><p>No private keys, contact lists or credentials. The issue you choose to submit on GitHub will be public.</p>") + panel("Already listed?", a("claim", "Inspect fee routes", "inline") + "<p>Listing is independent of developer acceptance. Request corrections or removal through the project tracker.</p>" + ext("https://github.com/cianmanrun/gitzec/issues", "Open tracker"))}</aside></div>`,
    );
  $("#form").oninput = () => ($("#result").innerHTML = "");
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    const d = getForm(),
      repo = d.projectUrl
        .trim()
        .replace(/^https:\/\/github\.com\//i, "")
        .replace(/\/$/, "");
    const result = $("#result");
    if (
      !validRepo.test(repo) ||
      repo.split("/").some((n) => /^\.{1,2}$/.test(n))
    )
      return (result.innerText = "Enter a public GitHub repository.");
    const token = JSON.stringify(d);
    result.innerText = "Checking GitHub…";
    try {
      const [r, i] = await Promise.all([
        github(repo),
        github(repo + "/issues/" + d.num),
      ]);
      if (
        r.archived ||
        r.fork ||
        !r.size ||
        i.pull_request ||
        i.state !== "open"
      )
        throw Error("Use an active, original repository and an open issue.");
      if (token !== JSON.stringify(getForm())) return;
      const body = `Repository: ${r.html_url}\nIssue: ${i.html_url}\nSupport: ${d.help}\n\n${d.need}\n\nAcceptance check: ${d.check}`;
      result.innerHTML = `<p>${esc(i.title)}</p><p>Review the public request on GitHub. Nothing has been submitted yet.</p>${ext("https://github.com/cianmanrun/gitzec/issues/new?title=" + enc("Directory request: " + r.full_name) + "&body=" + enc(body), "Continue to GitHub", "btn cream")}`;
    } catch (err) {
      result.innerText = err.message;
    }
  };
}
function work() {
  const list = projects
    .flatMap((p) => p.prs.map((r) => ({ ...r, p })))
    .sort((a, b) => new Date(b.updated) - new Date(a.updated));
  $("#main").innerHTML =
    intro(
      "Work tracker",
      "Did the patch land?",
      "Check a public GitHub pull request for its actual merge status. The feed below shows repository activity, including work independent of GitZec.",
    ) +
    wrap(`<div class="columns"><div>${panel("Pull request lookup", `<form id="form">${input("pr", "GitHub pull request URL", "https://github.com/owner/repo/pull/123", params.get("pr"), 'required type="url"')}<button class="btn black">Check on GitHub</button><div class="note" id="record" role="status"></div></form>`)}
 ${panel("Recent pull requests", `<p>Open at the ${day(catalog.checked)} UTC snapshot.</p><div id="prs"></div><button class="btn cream" id="more">Show more</button>`)}</div><aside>${panel("What counts as shipped?", roles.map(([name, txt]) => faq(name, txt)).join("") + "<p>A merge records accepted work. To check if the change reached users, inspect the project’s release notes separately.</p>") + panel("Community missions", "<p>After a milestone merges, propose the next task. Describe one user need and a test someone else can reproduce.</p>" + cta("developers", "Propose a task"))}</aside></div>`);
  let shown = 0;
  $("#more").onclick = () => {
    $("#prs").insertAdjacentHTML(
      "beforeend",
      list
        .slice(shown, shown + 8)
        .map(
          (r) =>
            `<div class="record"><div><small>${r.p.name} #${r.num}</small><br>${ext(gh(r.p) + "/pull/" + r.num, esc(r.title))}</div><button class="btn mini" data-pr="${gh(r.p)}/pull/${r.num}">Check</button></div>`,
        )
        .join(""),
    );
    shown += 8;
    $("#more").hidden = shown >= list.length;
  };
  $("#more").click();
  $("#prs").onclick = (e) => {
    if (e.target.dataset.pr) {
      $("#pr").value = e.target.dataset.pr;
      $("#form").requestSubmit();
      $("#form").scrollIntoView({ block: "center" });
    }
  };
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    const url = $("#pr").value,
      parts = url.match(
        /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)\/?$/i,
      );
    if (!parts)
      return ($("#record").innerText = "Paste a GitHub pull request link.");
    $("#record").innerText = "Checking GitHub…";
    try {
      const r = await github(parts[1] + "/pulls/" + parts[2]);
      if (url !== $("#pr").value) return;
      $("#record").innerHTML =
        `<strong>${r.merged ? "Merged · " + day(r.merged_at) : r.draft && r.state === "open" ? "Draft" : r.state === "closed" ? "Closed without merge" : "Open"}</strong><p>${ext(r.html_url, esc(r.title))}</p>${r.commits} commits · ${r.changed_files} files · +${r.additions} / −${r.deletions}`;
    } catch (e) {
      $("#record").innerText = e.message;
    }
  };
  if (params.has("pr")) $("#form").requestSubmit();
}
function studio() {
  if (route === "launch") launch();
  else if (route === "rooms") rooms();
  else if (route === "developers") developers();
  else if (route === "work") work();
  else agents();
}
