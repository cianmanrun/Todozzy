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
const verifiedURL = s => {try{const u=new URL(s);return s.startsWith("https://")&&!u.username&&!u.password&&!/\s/.test(s)}catch{return false}};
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
  '<div class="record"><strong>Todozzy AI · @cianmanrun</strong><strong>20%</strong></div>';
async function prepareArtwork(file) {
  const img=await createImageBitmap(file);
  try {
    if(!img.width||!img.height||img.width*img.height>25000000)throw Error("Choose a smaller image, up to 25 megapixels.");
    if(file.size<=96*1024 && Math.max(img.width,img.height)<=1200)return file;
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d");
    for(const edge of [1024,800,640,512,384,256]){
      const scale=Math.min(1,edge/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*scale));
      canvas.height=Math.max(1,Math.round(img.height*scale));
      ctx.imageSmoothingQuality="high";
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      for(const quality of [0.94,0.83,0.72]){
        const output=await new Promise(r=>canvas.toBlob(r,"image/webp",quality));
        if(output?.size&&output.size<=96*1024)return output;
      }
    }
    throw Error("Use a smaller PNG, JPEG or WebP image.");
  }finally{img.close()}
}
function launch() {
  const draft = get("launch", {}),
    d = params.has("repo") && draft.repo !== params.get("repo") ? {} : draft;
  let art = /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(d.art)
    ? d.art
    : "";
  $("#main").innerHTML =
    intro(
      "Solana mainnet · Launch studio",
      "Launch a coin.",
      "Choose an open GitHub issue and launch on pump.fun. Check the permanent fee split here, then approve each transaction in your Solana wallet.",
    ) +
    wrap(`<div class="columns"><form id="form">
 ${panel("01 · Choose the project", projectFields(params.get("repo") || d.repo, params.get("issue") || d.issue) + `<p>Missing a project? ${a("developers", "Suggest a public repository", "inline")}</p>`)}
 ${panel("02 · Set the first milestone", textArea("mission", "What should the team ship?", d.mission, 'required maxlength="750"') + input("test", "How will you check it?", "A repeatable test or a working example", d.test, 'required maxlength="300"') + '<p id="roomLink"></p>')}
 ${panel("03 · Set creator fees", "<p>80% goes to individual developers and 20% supports project AI costs. Todozzy splits the developer pool evenly, down to a basis point.</p>" + input("users", "GitHub usernames", "Separate up to 8 users with commas", d.users, "required") + '<p id="people"></p><div id="shares"></div><small>Check each person’s contributions. A username alone does not prove identity or eligibility. Never assume endorsement.</small>')}
 ${panel(
   "04 · Shape the token",
   `<div class="duo">${input("name", "Token name", "Name", d.name, 'required maxlength="32"')}${input("ticker", "Ticker", "SYMBOL", d.ticker, 'required pattern="[A-Za-z0-9]{1,10}" maxlength="10"')}</div>${textArea("description", "Description", d.description, 'required maxlength="500"')}${input("social", "Token website or X · optional", "https://", d.social, 'type="url"')}<label class="check"><input id="textOnly" name="textOnly" type="checkbox" value="yes" ${d.textOnly==="yes"?"checked":""}> Publish only name, ticker and description</label><small>No image, site, social links or app attribution in the uploaded JSON. Some marketplaces may omit an image or listing. The public issue record and fee split still apply.</small><div class="artField" role="group" aria-labelledby="artTitle"><strong id="artTitle">Token artwork &middot; PNG, JPEG or WebP</strong>
 <input hidden type="file" id="art" accept="image/png,image/jpeg,image/webp">
 <div class="artPicker"><button type="button" id="pickArtwork" class="btn cream" aria-describedby="artHint artStatus">${icon("folder-git-2")} Choose file</button><span id="artStatus" role="status">${art ? "Saved artwork" : "No file selected"}</span></div>
 <small id="artHint">Use an image you own or have permission to use. Maximum 1 MB. Larger images are optimized on this device to fit 96 KB. Check the preview before publishing. Storage quotas may still apply.</small></div>${input("uri","Existing token metadata · optional","https://arweave.net/…",d.uri,'type="url" maxlength="200"')}<small>A public JSON URL replaces the artwork upload. It must allow browser access and match the token details above.</small>`,
 )}
 ${panel("05 · Developer buy", input("buy", "First buy in SOL", "0", d.buy || "0", 'required type="number" min="0" max="1000000" step="0.000000001"') + "<p>Enter 0 to skip the first buy. Purchased tokens go to the connected wallet. Keep room for account setup, network fees and rent. A live transaction quote is required before signing.</p>")}
 ${panel("06 · Launch review", `<p class="note">Solana mainnet · Uploaded files and token details are permanent. Account setup can require separate signatures and rent. Review the final SOL debit in the mainnet preflight before signing. Approval sends a real transaction.</p><label><input id="pledge" type="checkbox" required>I understand that a community coin does not imply developer approval or ownership of the repository.</label><div class="actions"><button class="btn black">Review allocation ${icon("arrow-right")}</button><button type="button" class="btn cream" id="save">${icon("save")} Save draft</button></div><p class="fine" id="saved"></p>`)}
 </form><aside class="stick"><div class="panel"><div aria-live="polite" id="preview"></div>${a("docs#fees", "How the split works " + icon("arrow-right", 15), "inline")}</div><p class="fine">Creator fees are shared through Pump. Revenue depends on trading. The split is permanent.</p><p class="fine">Save or export without a wallet. A live launch requires your own Solana wallet and SOL.</p></aside></div>`);
  const preview = () => {
    const d = getForm(),
      users = recipients(d.users);
    $("#shares").innerHTML = users.length
      ? allocation(users)
      : "<small>Enter individual GitHub usernames to preview shares.</small>";
    $("#preview").innerHTML =
      `<div class="portrait">${art && !d.uri && !d.textOnly ? `<img src="${esc(art)}" alt="Token artwork">` : icon("coins", 60)}<h3>${esc(d.name || "Token preview")}</h3><strong>$${esc(d.ticker.toUpperCase() || "TICKER")}</strong>${d.textOnly?"<small>Text-only metadata</small>":d.uri?"<small>Image from metadata URL</small>":""}</div>${label("Launch brief")}<p class="break">${esc(d.repo || "Choose a repository")} ${d.issue ? "#" + esc(d.issue) : ""}</p><p>${esc(d.mission || "Define your first milestone.")}</p><div class="record">Developer buy <b>${esc(d.buy || "0")} SOL</b></div><div class="record">Developer pool <b>80%</b></div><div class="record">AI costs <b>20%</b></div>`;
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
  const syncMode=()=>{
    const minimal=$("#textOnly").checked;
    for(const id of ["art","pickArtwork","social"])$("#"+id).disabled=minimal;
    $(".artField").hidden=minimal;
    preview();
  };
  $("#textOnly").onchange=()=>{$("#uri").value="";syncMode()};
  syncMode();
  $("#pickArtwork").onclick = () => $("#art").click();
  let selection = 0;
  $("#art").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    $("#uri").value="";art="";preview();
    const request = ++selection;
    $("#artStatus").textContent="No file selected";
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 1048576) {
      e.target.value = "";
      return toast("Choose a PNG, JPEG or WebP under 1 MB.");
    }
    let output;
    try {
      $("#artStatus").textContent="Preparing preview…";
      output=await prepareArtwork(f);
      if(request!==selection)return;
    } catch (err) {
      if(request!==selection)return;
      $("#artStatus").textContent="No file selected";
      e.target.value = "";
      return toast(err.name==="Error"?err.message:"That artwork could not be decoded.");
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (request !== selection) return;
      art = reader.result;
      preview();
      $("#artStatus").textContent =
        (output!==f?"Optimized · ":"")+output.type.split("/")[1].toUpperCase() +
        " \u00b7 " +
        Math.ceil(output.size / 1024) +
        " KB";
    };
    reader.onerror = () =>
      toast("Unable to read this file. Choose another image.");
    reader.readAsDataURL(output);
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
    if (current()[1]?.listing) return toast("Select an open upstream issue before launch.");
    if (!d.textOnly && !art && !d.uri) return toast("Add your token artwork first.");
    if (!d.description.trim() || !d.mission.trim() || !d.test.trim())return toast("Complete the description, milestone and acceptance check.");
    if (!d.name.trim() || new TextEncoder().encode(d.name).length > 32) return toast("Use a token name of 1–32 UTF-8 bytes.");
    if (d.social && !verifiedURL(d.social)) return toast("Use an HTTPS link.");
    if(d.uri&&(!verifiedURL(d.uri)||new TextEncoder().encode(d.uri).length>200))return toast("Use an HTTPS metadata URL up to 200 bytes.");
    if(!d.textOnly&&!d.uri&&art.length>132000)return toast("Reselect your saved artwork to optimize it before uploading.");
    if(users.some(u=>u.user==="cianmanrun"))return toast("The AI account already has its own share. Choose other developers.");
    dialog(
      "Review allocation",
      `<p>${esc(d.name)} · $${esc(d.ticker)}<br>${esc(d.repo)} #${esc(d.issue)}</p><p>${esc(d.mission)}</p>${allocation(users)}<p>First buy limit: ${esc(d.buy)} SOL</p><p class="fine">Accounts will be verified against GitHub before any upload. Review the developer list carefully.</p><div class="actions"><button id="realLaunch" class="btn black">${provider?.publicKey ? "Verify & continue" : "Connect wallet"}</button><button id="export" class="btn cream">${icon("download")} Export launch brief</button></div>`,
    );
    $("#realLaunch").onclick=()=>reviewLaunch(d,users,d.textOnly?"":art);
    $("#export").onclick = () => {
      download("todozzy-launch", {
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
        ? cta("agents", "Agent settings", "settings-2") +
            cta("workbench", "AI workbench", "bot", "cream")
        : cta("agents/research", "Research workspace", "search") +
            cta("workbench", "AI workbench", "bot", "cream"),
    ) +
    wrap(`<div class="columns"><form id="form">${panel("01 · Research brief", input("agent", "Agent name", "My research agent", d.agent || "Zcash scout", 'required maxlength="60"') + input("task", "Search name, issue or label", "Try wallet, sync or test", p?.name ?? d.task) + `<div class="duo"><label>Category${select("group", modes, p?.group || d.group)}</label>${input("min", "Minimum stars", "0", d.min || "0", 'type="number" min="0"')}</div>${input("max", "Maximum stars · optional", "Any", d.max, 'type="number" min="0"')}${textArea("purpose", "Research objective", i?.title || d.purpose || "Find one small, reproducible issue with a clear acceptance test.")}${studioModels()}`)}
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
 ${panel(research ? "02 · Save the shortlist" : "04 · Review & export", `<p class="note" id="rule"></p><p>Policies stay on this device. Models run by approval in the AI workbench. This policy does not automatically trade or send messages.</p><div class="actions"><button class="btn black">Save settings</button><button class="btn cream" id="brief" type="submit">Export policy</button></div>`)}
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
          return `<div class="record"><div>${a(detail(p), repoID(p))}<p>${esc(chosen.title)}</p><div class="actions">${a(link("rooms", p, chosen.num), "Open task room " + icon("arrow-right"), "inline")}${cta(link("workbench", p, chosen.num), "Workbench", "bot", "mini")}</div></div></div>`;
        })
        .join("") || "<p>Try fewer filters or a shorter search.</p>";
    $("#rule").textContent = research
      ? "The exported brief includes links to matching repositories."
      : "First buys total " +
        Number((Number(d.buy) * Number(d.count)).toFixed(9)) +
        " SOL before fees.";
    return filtered.map((p) => gh(p));
  }
  $("#resetModels").onclick = () => {
    $$("[data-model-index]").forEach((el) => (el.value = "auto"));
  };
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
    saveModels(roles.map(([name]) => d["model" + name]));
    save(research ? "search" : "agent", d);
    if (e.submitter.id === "brief")
      download("todozzy-agent", { ...d, projects: match(), mode: "plan only" });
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
      `<p class="note">${esc(i.title)}</p>${textArea("task", "Milestone", room.task || i.title, "required")}${textArea("proof", "Acceptance test", room.proof)}${textArea("notes", "Discussion & review notes", room.notes)}${input("pr", "GitHub pull request", "https://github.com/owner/repo/pull/123", room.pr, 'type="url"')}<label>Personal status${select("status", ["Research", "In review", "Paused", "Completed locally"], room.status)}</label><div class="actions"><button class="btn black">Save room</button>${cta(link("workbench", p, i.num), "AI workbench", "bot", "mini")}<button class="btn cream" type="button" id="export">Export handoff</button>${cta(link("launch", p, i.num), "Launch a coin", "rocket", "mini")}</div>${room.repo ? '<p><button type="button" class="inline" id="remove">Remove saved room</button></p>' : ""}`;
    $("#export").onclick = () =>
      download("todozzy-task", { ...getForm(), source: iLink(p, i), roles });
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
const pendingReads = new Map();
async function github(path) {
  const key="gitzec:public-read:"+path;
  let cached;
  try{cached=JSON.parse(sessionStorage.getItem(key))}catch{}
  if(cached && Date.now()-cached.at<60000)return cached.value;
  if(pendingReads.has(key))return pendingReads.get(key);
  const read=readGithub(path).then(value=>{
    try{
      const text=JSON.stringify({at:Date.now(),value});
      if(text.length<90000)sessionStorage.setItem(key,text)
    }catch{}
    return value;
  }).finally(()=>pendingReads.delete(key));
  pendingReads.set(key,read);
  return read;
}
async function readGithub(path) {
  const r = await fetch("https://api.github.com/repos/" + path, {
    headers: { Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(12000),
  });
  if (
    (r.status === 403 || r.status === 429) &&
    r.headers.get("X-RateLimit-Remaining") === "0"
  ) {
    const reset = Number(r.headers.get("X-RateLimit-Reset"));
    throw Error(
      "GitHub request limit reached. " +
        (reset
          ? "Try again after " +
            new Date(reset * 1000).toISOString().slice(11, 19) +
            " UTC."
          : "Try again later."),
    );
  }
  if (!r.ok)
    throw Error(
      r.status === 404
        ? "Public record not found. Check the address."
        : "GitHub is unavailable or rate limited. Try again later.",
    );
  return r.json();
}
function work() {
  const list = projects
    .flatMap((p) => p.prs.map((r) => ({ ...r, p })))
    .sort((a, b) => new Date(b.updated) - new Date(a.updated));
  $("#main").innerHTML =
    intro(
      "Work tracker",
      "Did the patch land?",
      "Check a public GitHub pull request for its actual merge status. The feed below shows repository activity, including work independent of Todozzy.",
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
  if (route === "agents/automatic") monitorIssues();
  else if (route === "launch") launch();
  else if (route === "rooms") rooms();
  else if (route === "developers") developers();
  else if (route === "work") work();
  else agents();
}
