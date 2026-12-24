const sampleRepo = "ZcashFoundation/zcash-grant-system",
  sampleIssue = 503;
const walkthrough = [
  [
    "Scout",
    "Find the cause",
    "A grant recipient clicked a payment link that included the label TXID: before the transaction ID. The email helper copied the whole input into the URL.",
    "Reported on GitHub",
    "search",
  ],
  [
    "Builder",
    "Draft a fix",
    "Strip the label only when it precedes a complete 64-digit hexadecimal ID. Leave ordinary IDs and other inputs unchanged.",
    "1 file changed",
    "code-xml",
  ],
  [
    "Reviewer",
    "Test the change",
    "The original link failed the reported case. The proposed helper passed six focused checks, including mixed case, pasted spaces and short inputs.",
    "6 / 6 URL checks passed",
    "git-branch",
  ],
  [
    "Steward",
    "Hand it to a human",
    "A contributor must review the change and submit a pull request. The Zcash project maintainers decide what gets merged. Once accepted, the community can propose the next task.",
    "Patch ready for review",
    "git-pull-request",
  ],
];
function pilotStory() {
  return wrap(
    `<section id="example" class="story"><div class="row storyTop"><h2>How AI helps on issue #503</h2>${a("workbench", "AI workbench " + icon("arrow-right"), "inline")}</div>
 <p>See how four roles work together on a real GitHub issue. A human reviews the draft and the original project decides whether to accept it.</p>
 <div class="folio"><div class="roleRail">${walkthrough.map(([name, action, , , ic], j) => `<button data-phase="${j}" aria-pressed="${j === 0}">${icon(ic, 21)}<span>${name}<small>${action}</small></span></button>`).join("")}</div>
 <div class="caseLeaf">${label("Zcash Grant System &nbsp; / &nbsp; #503")}<h3>A broken link in a payment email</h3><div id="caseText" aria-live="polite"></div>
 <div class="row caseActions">${cta("workbench#proof", "Inspect the patch", "arrow-right", "mini")}<button id="phaseNext" class="inline"></button></div></div></div></section>`,
    "pilot",
  );
}
function bindStory() {
  const buttons = $$("[data-phase]");
  let step = 0;
  function choose(j) {
    step = j;
    const [name, , desc, result] = walkthrough[j];
    buttons.forEach((b, n) => b.setAttribute("aria-pressed", n === j));
    $("#caseText").innerHTML = `<p>${desc}</p><b>${result}</b>`;
    $("#phaseNext").innerHTML =
      (j === 3 ? "Start again" : "Next · " + walkthrough[j + 1][0]) +
      " " +
      icon("arrow-right", 15);
  }
  buttons.forEach((b, n) => (b.onclick = () => choose(n)));
  $("#phaseNext").onclick = () => choose((step + 1) % buttons.length);
  choose(0);
}
function diffView(raw) {
  return `<pre class="changeSet" tabindex="0" aria-label="Code changes">${raw
    .split("\n")
    .map(
      (line) =>
        `<span class="${line.startsWith("+") ? "added" : line.startsWith("-") ? "removed" : ""}">${esc(line)}</span>`,
    )
    .join("\n")}</pre>`;
}
function savePatch(raw, name) {
  const href = URL.createObjectURL(new Blob([raw], { type: "text/plain" })),
    el = document.createElement("a");
  el.href = href;
  el.download = name;
  el.click();
  setTimeout(() => URL.revokeObjectURL(href), 1500);
}
async function pilotEvidence(host, p) {
  try {
    const d = await json("grant503");
    if (!host.isConnected) return;
    const sample = d.cases[0];
    host.innerHTML = `<div class="pilotProof"><div class="row">${label("AI-assisted patch · local review")}<strong>Not submitted</strong></div>
 <h3>Repair the payment link</h3><p>The transaction label became part of the URL. The proposed change removes it when a complete transaction ID follows.</p>
 <div class="urlDemo"><small>Reported link</small><code>${esc(sample.before)}</code><small>Proposed link</small><code>${esc(sample.after)}</code></div>
 ${ext(gh(p) + "/blob/" + d.sha + "/" + d.path + "#L44", esc(d.path) + " @ " + esc(d.sha.slice(0, 7)))}
 ${diffView(d.patch)}
 <div class="actions"><button class="btn black" id="reviewPilot">Review this patch</button><button class="btn mini" id="downloadPatch">Download patch ${icon("download")}</button>${ext("https://github.com/cianmanrun/Todozzy/blob/main/tools/check_pilot.py", "Reproduce in Python")}</div>
 <h3>Regression checks</h3><p>Python checked the URL helper against a pinned source revision. Replay the same inputs with a browser equivalent below. Full application tests and maintainer review are still open.</p>
 <div class="testLine"><button class="btn black" id="recheck">Replay checks</button><strong id="checkSummary" role="status"></strong></div><div id="testEvidence"></div></div>`;
    host.querySelector("#reviewPilot").onclick = () => reviewExcerpt(d.patch);
    host.querySelector("#downloadPatch").onclick = () =>
      savePatch(d.patch, "grant-503.patch");
    const run = () => {
      let passed = 0;
      host.querySelector("#testEvidence").innerHTML = d.cases
        .map((c) => {
          const actual =
            "https://chain.so/tx/ZEC/" +
            c.value.replace(/^\s*txid\s*:\s*([a-f0-9]{64})\s*$/i, "$1");
          const ok = actual === c.expected && actual === c.after;
          if (ok) passed++;
          return `<details><summary>${esc(c.label)}<b>${ok ? "Pass" : "Mismatch"}</b></summary><div class="urlDemo"><small>Input</small><code>${esc(c.value)}</code><small>Expected</small><code>${esc(c.expected)}</code><small>Browser output</small><code>${esc(actual)}</code></div></details>`;
        })
        .join("");
      host.querySelector("#checkSummary").textContent =
        passed + " / " + d.cases.length + " passed";
    };
    host.querySelector("#recheck").onclick = () => {
      run();
      toast("Browser checks finished");
    };
    run();
  } catch {
    host.textContent = "Patch evidence could not be loaded. ";
    const b = document.createElement("button");
    b.className = "inline";
    b.textContent = "Retry";
    b.onclick = () => pilotEvidence(host, p);
    host.append(b);
  }
}
function workbench() {
  const pinned = projects.find((p) => p.name === sampleRepo);
  if (pinned && !pinned.issues.some((i) => i.num === sampleIssue))
    pinned.issues = [
      ...pinned.issues,
      {
        num: sampleIssue,
        title: "Wrong explorer link in milestone paid email",
        updated: null,
      },
    ];
  const repo = params.get("repo") || sampleRepo,
    issue = params.get("issue") || (repo === sampleRepo ? sampleIssue : null);
  $("#main").innerHTML =
    intro(
      "AI workbench",
      "From issue to patch.",
      "Pick a task, inspect a proposed change and check what GitHub actually accepted. You control what gets submitted.",
    ) +
    wrap(
      `<section class="bench"> <div class="benchSelect">${projectFields(repo, issue).replace("Open issue", "Issue or request")}</div><div id="benchView"></div></section>`,
    );
  let release = () => {};
  bindProject((p, i, changed) => {
    release();
    const view = $("#benchView");
    if (!i) {
      view.innerHTML = blank(
        "Choose a task",
        "Select a repository and issue to open a workbench.",
      );
      return;
    }
    if (changed)
      history.replaceState(null, "", url(link("workbench", p, i.num)));
    const sample = p.name === sampleRepo && i.num === sampleIssue && !i.listing;
    const key = p.name + "#" + i.num,
      room = get("rooms", {})[key] || {};
    view.innerHTML = `<div class="benchTitle">${label((i.listing ? "Developer request" : "GitHub issue") + " #" + i.num)}<h2>${esc(i.title)}</h2><button class="inline" id="jumpAI">${icon("bot")} Choose models &amp; run</button></div>
 <div class="benchGrid"><div>
 ${panel(
   "Draft with AI",
   `<p>Pick a role and model. Add public source code or review notes. Review the prompt before sending. Todozzy never executes a patch or posts to GitHub.</p>
 <details id="sourceTools"></details>
 <div id="modelRoles" class="pills rolePills">${roles.map(([r], n) => `<button data-job="${n}" aria-pressed="${n === 0}">${r}</button>`).join("")}</div>
 <p id="jobHelp"></p>${cloudAI.controls()}${textArea("context", "Code or task context", room.proof || "", 'maxlength="6000" placeholder="Paste relevant public code. Leave out secrets."')}
 <div class="contextTools"><button class="inline" id="pullIssue">Load issue text</button>${sample ? '<button class="inline" id="loadSource">Use #503 source</button>' : ""}</div>
 <div class="actions aiActions"><button id="draft" class="btn black">Run role</button><button id="runTeam" class="btn cream">Run all four</button><button id="copyJob" class="inline">Copy prompt</button><button id="stopAI" class="btn cream" hidden>Stop</button></div><p role="status" class="fine" id="device"></p><div id="teamReport"></div><div id="drafts"></div><details id="importPanel"><summary>Bring a draft from another assistant</summary>${textArea("externalDraft", "Paste the response for the selected role", "", "maxlength=20000")}<button id="importDraft" class="btn mini">Save external draft</button><p class="fine">Saved on this device and included in your export. This replaces the selected role's draft.</p></details>`,
 )}
 ${sample ? '<section id="proof" class="panel">Loading patch evidence…</section>' : ""}
 ${panel(
   "Code review & GitHub checks",
   `<p>Attach a public pull request from this repository to inspect its changes. A matching repository alone doesn’t prove it fixes this issue. This device keeps the last five distinct updates for this task.</p>
 <form id="prForm">${input("pullInput", "Pull request URL", gh(p) + "/pull/123", room.pr || "", 'type="url" required')}<div class="actions"><button class="btn black" id="inspect">Inspect PR</button><button type="button" hidden id="follow" class="btn cream">Watch PR</button></div></form>
 <p id="prStatus" role="status"></p><div id="reviewHistory"></div><div id="reviewResult"></div>`,
 )}
 </div><aside>${panel(
   "Task record",
   `<div class="milestones">
 <div><b>Scout · Issue</b><p id="scoutResult">${i.listing ? "Developer submission" : "Catalog snapshot"} · ${day(i.updated)}</p><button class="inline" id="checkIssue">Refresh from GitHub ${icon("refresh-cw", 16)}</button></div>
 <div><b>Builder · Change</b><p id="builderResult">${sample ? "Local patch · 1 file" : "No pull request inspected"}</p></div>
 <div><b>Reviewer · Tests</b><p id="testerResult">${sample ? "6 focused Python checks passed. No upstream CI run." : "No test results attached"}</p></div>
 <div><b>Steward · Decision</b><p id="decision">${sample ? "Review before submitting" : "Waiting for pull request evidence"}</p></div></div>
 <button class="btn black" id="exportTask">Export record ${icon("download")}</button>`,
 )}
 ${panel("Next steps", `<p>${esc(room.task || i.title)}</p><div class="benchLinks">${cta(link("rooms", p, i.num), "Project room", "arrow-right", "mini")}${a(link("launch", p, i.num), "Launch a coin", "inline")}${a("developers", "Propose the next task", "inline")}${sample ? "" : a("workbench", "See the #503 patch", "inline")}</div>`)}
 </aside></div>`;
    $("#jumpAI").onclick = () => {
      $("#modelRoles").closest("section").scrollIntoView({ block: "start" });
      $("#roleModel").focus({ preventScroll: true });
    };
    if (sample) pilotEvidence($("#proof"), p);
    const task = {
      repo: p.name,
      issue: i.num,
      title: i.title,
      url: iLink(p, i),
      snapshot: i.updated,
      example: sample
        ? new URL(root + "data/grant503.json", location.href).href
        : undefined,
    };
    const ctx = $("#context");
    function putText(value) {
      if (!ctx.isConnected || ctx.disabled) return;
      if (
        ctx.value &&
        ctx.value !== value &&
        !confirm("Replace the current task context?")
      )
        return;
      ctx.value = value.slice(0, 6000);
      ctx.focus();
      if (value.length > 6000) toast("Using only the first 6,000 characters.");
    }
    if (sample)
      $("#loadSource").onclick = async () => {
        try {
          const d = await json("grant503");
          const baseline = d.patch
            .split("\n")
            .filter((s) => s.startsWith(" "))
            .map((s) => s.slice(1))
            .join("\n")
            .trim();
          putText(
            `${d.path} @ ${d.sha}\n${baseline}\n\nReported input: ${d.cases[0].value}\nExpected URL: ${d.cases[0].expected}`,
          );
        } catch {
          toast("Source unavailable. Try again.");
        }
      };
    $("#pullIssue").onclick = async (e) => {
      const button = e.currentTarget;
      button.disabled = true;
      try {
        const issue = await github(
          (i.listing ? "cianmanrun/Todozzy" : p.name) + "/issues/" + i.num,
        );
        putText(issue.title + "\n" + (issue.body || "No issue description."));
      } catch (e) {
        toast(e.message);
      } finally {
        button.disabled = false;
      }
    };
    sourceTools(p, task, putText);
    const stopAI = localDrafts(task, room);
    const stopPR = observePR(task, p);
    release = () => {
      stopAI();
      stopPR();
    };
    const refresh = $("#checkIssue"),
      info = $("#scoutResult");
    refresh.onclick = async () => {
      refresh.disabled = true;
      info.textContent = "Checking GitHub…";
      try {
        const r = await github(
          (i.listing ? "cianmanrun/Todozzy" : p.name) + "/issues/" + i.num,
        );
        task.github = {
          state: r.state,
          title: r.title,
          comments: r.comments,
          updated: r.updated_at,
          readAt: new Date().toISOString(),
        };
        info.textContent =
          `${r.state} · ${r.comments} comments · ${day(r.updated_at)}` +
          (r.title === i.title ? "" : " · " + r.title);
      } catch (e) {
        info.textContent = e.message;
      } finally {
        refresh.disabled = false;
      }
    };
    $("#exportTask").onclick = () => download("todozzy-issue-" + i.num, task);
  });
}
