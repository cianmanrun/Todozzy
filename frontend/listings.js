const tracker = "https://github.com/cianmanrun/Todozzy/issues";
const trackerSearch =
  tracker + "?q=" + enc('is:issue in:title "Todozzy listing"');
const supportTypes = [
  "Code contribution",
  "Testing",
  "Documentation",
  "Funding",
  "Design",
  "Review",
];
function requestPanel(r) {
  return panel(
    esc(r.repo.name),
    `<div class="tags"><span class="tag Wallets">${esc(r.help)}</span>${r.maintainer ? "<small>Maintainer confirmed</small>" : "<small>Community suggestion</small>"}</div><p>${esc(r.need)}</p>${r.sourceIssue ? ext(r.sourceIssue, "Linked issue") : ""}${r.check ? "<p>Acceptance check · " + esc(r.check) + "</p>" : ""}<div class="actions">${ext(tracker + "/" + r.number, "Original request")}${a(detail(r.repo), "Project page " + icon("arrow-right"), "inline")}</div>`,
  );
}
function requestBoard() {
  const issues = projects.flatMap((p) =>
    p.issues
      .filter(
        (i) =>
          !i.listing &&
          i.labels.some((l) => /good first issue|help wanted/i.test(l)),
      )
      .map((i) => ({ p, i })),
  );
  $("#main").innerHTML =
    intro(
      "Open calls",
      "Developer requests.",
      "Find a concrete way to help a Zcash project. Project listings and repository issue labels are shown separately.",
      cta("developers", "List your project", "plus") +
        ext(trackerSearch, "Review queue", "btn cream"),
    ) +
    wrap(
      `<div class="columns"><div><div class="row filters"><h2>Reviewed listings</h2>${select("type", ["All needs", "Listing", ...supportTypes], "", "Filter requests")}</div><div id="reviewed"></div>${panel("Awaiting review",'<p>Unreviewed public submissions. Listing and funding require separate decisions.</p><button class="btn cream" id="fetchPending">Check open requests</button><div id="pendingList" role="status"></div>')}</div><aside>${panel("Help wanted on GitHub", "<p>Issues tagged by their repositories. Check GitHub for the latest status.</p>" + (issues.map(({ p, i }) => `<div class="record"><div><small>${esc(p.name)} #${i.num}</small><p>${ext(iLink(p, i), esc(i.title))}</p>${a(link("rooms", p, i.num), "Open a task room", "inline")}</div></div>`).join("") || a("explore", "Browse tasks", "inline")))}${panel("How review works", "<p>We check the repository, its Zcash connection and the requested work. A maintainer badge requires separate public evidence. Submitting a project never creates a coin or assigns rewards.</p>" + ext(trackerSearch, "Find your request"))}</aside></div>`,
    );
  const draw = () => {
    $("#reviewed").innerHTML =
      requests
        .filter((r) => !$("#type").selectedIndex || r.help === $("#type").value)
        .map(requestPanel)
        .join("") ||
      blank(
        requests.length ? "No matching requests" : "No reviewed requests yet",
        "Share an open repository or ask for help with a specific milestone.",
        cta("developers", "Submit a request"),
      );
  };
  $("#fetchPending").onclick=async e=>{
    const b=e.currentTarget,el=$("#pendingList");
    b.disabled=true;el.textContent="Checking GitHub…";
    try{
      const rows=await github("cianmanrun/Todozzy/issues?state=open&per_page=100&sort=updated");
      const titles=rows.filter(r=>!r.pull_request&&r.title.startsWith("Todozzy listing: ")&&!requests.some(q=>q.number===r.number));
      el.innerHTML=titles.map(r=>'<div class="record">'+ext(tracker+"/"+r.number,esc(r.title.slice(17)))+'<small>#'+r.number+'</small></div>').join("")||"<p>No pending requests among the latest 100 open records.</p>";
    }catch(e){el.textContent=e.message}finally{b.disabled=false}
  };
  $("#type").onchange = draw;
  draw();
}
function developers() {
  const d = get("listing", {}),
    help = params.get("mode") === "support" || d.mode === "Request help";
  $("#main").innerHTML =
    intro(
      "Developer portal",
      "List your project.",
      "Share a public Zcash repository at any stage. You can also ask for help with a feature, a test or a release.",
      cta("requests", "Developer requests", "arrow-right", "cream"),
    ) +
    wrap(`<div class="columns"><form id="form">${panel(
      "01 · Your repository",
      `<label>Submission type${select("mode", ["List a project", "Request help"], help ? "Request help" : "List a project")}</label>` +
        input(
          "projectUrl",
          "Public GitHub repository",
          "https://github.com/owner/repo",
          params.get("repo") || d.projectUrl,
          'required maxlength="150"',
        ) +
        `<div class="duo"><label>Category${select("category", groups.slice(1, 5), d.category)}</label><label>Your role${select("relation", ["Maintainer", "Contributor", "Community member"], d.relation || "Community member")}</label></div>` +
        input(
          "num",
          "GitHub issue number · optional",
          "Example: 42",
          d.num,
          'type="number" min="1" max="99999999"',
        ),
    )}
 ${panel(
   "02 · What are you building?",
   `<label>Support needed${select("help", supportTypes, d.help)}</label>` +
     textArea(
       "need",
       "Describe the project and how it uses Zcash",
       d.need,
       'required minlength="20" maxlength="750"',
     ) +
     input(
       "check",
       "What would a successful contribution look like?",
       "A clear, repeatable result",
       d.check,
       'maxlength="250"',
     ) +
     `<div class="actions"><button class="btn black" id="lookup">Check GitHub & preview</button><button type="button" id="saveList" class="btn cream">Save draft</button></div><div id="result" aria-live="polite"></div>`,
 )}
 </form><aside>${panel("From submission to listing", "<h3>1. Check the source</h3><p>Todozzy checks for an active public repository with code. A linked issue must be open. You can leave it blank.</p><h3>2. Submit on GitHub</h3><p>Review the prepared request, then submit it using your GitHub account. Your request and username will be public.</p><h3>3. Follow the review</h3><p>After review, accepted projects appear in the directory and on the requests board. Maintainer status is checked separately.</p>" + ext(trackerSearch, "Track submissions"))}
 ${panel("Check a submission", input("requestNumber", "Todozzy request number", "Number from your issue URL", "", 'type="number" min="1"') + '<button id="status" class="btn cream">Check status</button><div id="response" role="status"></div>')}
 ${panel("Protect your information", "<p>Do not submit private keys, credentials or private contact details. Creating a listing does not launch a coin or change a fee route.</p>" + a("docs#privacy", "Privacy guide", "inline"))}</aside></div>`);
  const fields = () => {
    const needs = $("#mode").selectedIndex === 1;
    $("#check").required = needs;
    $("#check").placeholder = needs
      ? "Required for help requests"
      : "Optional for a project listing";
    $("#help").parentElement.hidden = !needs;
  };
  fields();
  $("#mode").onchange = fields;
  $("#saveList").onclick = () => {
    save("listing", getForm());
    toast("Listing draft saved on this device");
  };
  $("#form").oninput = () => $("#result").replaceChildren();
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    const d = getForm(),
      repo = d.projectUrl
        .trim()
        .replace(/^https:\/\/github\.com\//i, "")
        .replace(/\/$/, "")
        .replace(/\.git$/i, "");
    const result = $("#result");
    if (
      !validRepo.test(repo) ||
      repo.split("/").some((n) => /^\.{1,2}$/.test(n)) ||
      !login.test(repo.split("/")[0])
    )
      return (result.innerText =
        "Enter a public GitHub repository URL or owner/repo.");
    if (d.need.trim().length < 20 || ($("#check").required && !d.check.trim()))
      return (result.innerText =
        "Describe your project and the result you need.");
    const token = JSON.stringify(d);
    result.innerText = "Checking GitHub…";
    $("#lookup").disabled = true;
    try {
      const [r, i] = await Promise.all([
        github(repo),
        d.num ? github(repo + "/issues/" + d.num) : null,
      ]);
      if (r.archived || r.fork || r.disabled || r.private || !r.size)
        throw Error("Choose an active, original public repository with code.");
      if (i && (i.pull_request || i.state !== "open"))
        throw Error("Enter an open issue number, or leave the number blank.");
      if (token !== JSON.stringify(getForm())) return;
      const existing = projects.find(
        (p) => p.name.toLowerCase() === r.full_name.toLowerCase(),
      );
      const already = existing && d.mode === "List a project";
      const clean = (s) => s.trim().replace(/\s+/g, " ");
      const body = `Repository: ${r.html_url}\nCategory: ${d.category}\nRole: ${d.relation}\nIssue: ${i?.html_url || "None"}\nSupport: ${d.mode === "List a project" ? "Listing" : d.help}\nDescription: ${clean(d.need)}\nAcceptance: ${clean(d.check) || "None"}`;
      const destination =
        tracker +
        "/new?title=" +
        enc("Todozzy listing: " + r.full_name) +
        "&body=" +
        enc(body);
      result.innerHTML = `<div class="note"><b>${ext(r.html_url, esc(r.full_name))}</b><p>${esc(r.description)}<br>${r.stargazers_count} stars · ${r.forks_count} forks</p>${i ? ext(i.html_url, esc(i.title)) : ""}<p>${esc(d.need)}</p>${already ? "This repository is already in the directory. You can add a specific help request." : "Confirm on GitHub to send this public request. Nothing has been submitted yet."}</div><div class="actions">${already ? a(detail(existing), "View project", "btn black") + '<button type="button" id="ask" class="btn cream">Request help</button>' : ext(destination, "Continue to GitHub", "btn black")}<button class="inline" type="button" data-copy="${esc(body)}">Copy request</button></div>`;
      if ($("#ask"))
        $("#ask").onclick = () => {
          $("#mode").selectedIndex = 1;
          fields();
          result.replaceChildren();
          $("#help").focus();
        };
      result.scrollIntoView({ block: "nearest" });
    } catch (e) {
      if (token === JSON.stringify(getForm())) result.innerText = e.message;
    } finally {
      $("#lookup").disabled = false;
    }
  };
  $("#status").onclick = async () => {
    const n = $("#requestNumber").value;
    if (!/^[1-9]\d{0,8}$/.test(n))
      return ($("#response").innerText = "Enter a valid Todozzy issue number.");
    $("#response").innerText = "Checking…";
    try {
      const r = await github("cianmanrun/Todozzy/issues/" + n);
      if (
        r.pull_request ||
        !["Todozzy listing: ", "GitZec listing: "].some((prefix) =>
          r.title.startsWith(prefix),
        )
      )
        throw Error("This is not a Todozzy listing request.");
      const listed = requests.some((x) => x.number === +n);
      $("#response").innerHTML =
        `<p>${listed ? "Listed" : r.state === "closed" ? "Closed · not listed" : "Open · awaiting review"}<br>${ext(r.html_url, esc(r.title.replace(/^GitZec listing: /, "Todozzy listing: ")))}</p>`;
    } catch (e) {
      $("#response").innerText = e.message;
    }
  };
}
