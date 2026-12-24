function roleRunner({ task, signal, drafts, role, choose, display, prompt }) {
  const selector = $("#roleModel"),
    hint = $("#device"),
    info = $("#routeHint"),
    button = $("#draft"),
    access = $("#access"),
    team = $("#runTeam"),
    stop = $("#stopAI"),
    report = $("#teamReport");
  const builtin = globalThis.LanguageModel,
    options = {
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
    };
  const choices = modelPrefs();
  let availability = "checking",
    pending;
  const usable = () =>
    ["available", "downloading", "downloadable"].includes(availability);
  const resolution = (n) =>
    choices[n] === "auto"
      ? cloudAI.mode()
        ? aiDefaults[n]
        : usable()
          ? "device"
          : aiDefaults[n]
      : choices[n];
  function update() {
    const n = role(),
      id = resolution(n),
      local = id === "device",
      accessMode = cloudAI.mode();
    $("#roleName").textContent = roles[n][0];
    selector.innerHTML = modelOptions(choices[n], n);
    selector.value = choices[n];
    if (!accessMode && usable())
      selector.options[0].textContent = "Auto \u00b7 On-device model";
    access.textContent =
      accessMode === "project"
        ? "Project access"
        : accessMode
          ? "Connected · Manage"
          : "Connect AI";
    const note = local
      ? usable()
        ? availability === "available"
          ? "Ready on this device. No cloud charges."
          : "First use may download a browser model."
        : "This browser has no available local model. Choose a cloud model or copy your prompt."
      : accessMode
        ? accessMode === "project"
          ? "Project sponsorship · subject to approval"
          : "Your OpenRouter account · usage may cost credits"
        : "Connect OpenRouter or choose an available on-device model.";
    info.textContent =
      (choices[n] === "auto" ? "Auto selected " : "Selected ") +
      aiName(id) +
      ". " +
      note;
    button.textContent = local
      ? "Run on device"
      : accessMode
        ? "Review & run"
        : "Run " + roles[n][0];
    const gated = !!pending || availability === "checking";
    button.disabled = gated || (local && !usable());
    team.disabled = gated;
    access.disabled = selector.disabled = !!pending;
    for (const b of $$(".contextTools button")) b.disabled = !!pending;
    stop.hidden = !pending;
    if (!pending) hint.textContent = "";
    $("#importDraft").disabled = !!pending;
    $("#copyJob").disabled = !!pending;
    for (const el of $$("#drafts button")) el.disabled = !!pending;
  }
  const onAccess = () => {
    if (!signal.aborted) update();
  };
  window.addEventListener("ai-access", onAccess, { signal });
  selector.onchange = () => {
    choices[role()] = selector.value;
    update();
    saveModels(choices);
  };
  access.onclick = cloudAI.connect;
  const clean = () => {
    pending?.abort();
  };
  stop.onclick = clean;
  signal.addEventListener("abort", clean, { once: true });
  window.addEventListener("pagehide", clean, { signal });
  async function check() {
    try {
      availability = (await builtin?.availability(options)) || "unavailable";
    } catch {
      availability = "unavailable";
    }
    if (!signal.aborted) update();
  }
  async function deviceRun(text, runSignal) {
    let session;
    try {
      session = await builtin.create({
        ...options,
        signal: runSignal,
        monitor(m) {
          m.addEventListener("downloadprogress", (e) => {
            hint.textContent =
              "Loading local model · " + Math.round(e.loaded * 100) + "%";
          });
        },
      });
      const result = await session.prompt(text, { signal: runSignal });
      if (!result?.trim()) throw Error();
      return {
        text: result,
        model: "Browser model",
        requested: "device",
        billing: "on-device",
      };
    } catch {
      throw Error(
        "On-device generation stopped. Try a shorter excerpt or another model.",
      );
    } finally {
      session?.destroy();
    }
  }
  function review(indices) {
    if (pending) return;
    const plan = indices.map((n) => ({
      n,
      name: roles[n][0],
      id: resolution(n),
      input: prompt(n),
    }));
    if (plan.some((r) => r.id === "device") && !usable()) {
      hint.textContent =
        "One role requires an unavailable on-device model. Change its model before running.";
      return;
    }
    const online = plan.some((r) => r.id !== "device");
    if (!AbortSignal.any || !AbortSignal.timeout) {
      hint.textContent =
        "This browser needs an update to run AI requests. You can still copy your prompt.";
      return;
    }
    if (online && !cloudAI.mode()) {
      cloudAI.connect();
      return;
    }
    if (plan.some((r) => /sk-or-[a-z0-9_-]{12,}/i.test(r.input))) {
      hint.textContent =
        "Remove the API key from your context before continuing.";
      return;
    }
    const payer =
      cloudAI.mode() === "project"
        ? "the project budget"
        : "your OpenRouter credits";
    dialog(
      plan.length > 1 ? "Review four roles" : "Review " + plan[0].name,
      `<div class="aiReview"><p>${online ? "Cloud prompts go to OpenRouter and the selected provider. Usage draws from " + payer + ". Each cloud call is limited to 1,800 output tokens." : "All selected roles will run on this device. Your browser may need to download a model."}</p>
   ${plan.length > 1 ? "<p>Each role receives the previous draft (up to 6,000 characters). Later providers may see earlier outputs. If a role fails, the team stops.</p>" : ""}
   ${plan.map((r) => `<details><summary>${r.name}<span>${esc(aiName(r.id))}</span></summary><pre class="agentText">${esc(r.input)}</pre></details>`).join("")}
   <p class="fine">Expand a role to inspect its input. Successful results replace saved drafts for this task. Check for confidential material before continuing.</p>
   <div class="actions"><button class="btn black" id="confirmAI">${plan.length > 1 ? "Run four roles" : "Run " + plan[0].name}</button><button class="inline" data-close>Cancel</button></div></div>`,
    );
    $("#confirmAI").onclick = () => {
      $("#modal").close();
      if (!signal.aborted && !pending) run(plan);
    };
  }
  async function run(plan) {
    pending = new AbortController();
    const abort = pending.signal;
    const progress = plan.map(() => "Waiting");
    let last = "",
      completed = 0,
      warning = "";
    function reflect() {
      report.innerHTML = `<div class="runLog">${plan.map((item, j) => `<div><strong>${item.name}</strong><span>${esc(aiName(item.id))}</span><b>${progress[j]}</b></div>`).join("")}</div>`;
    }
    try {
      for (const [j, item] of plan.entries()) {
        if (signal.aborted || abort.aborted) break;
        choose(item.n);
        progress[j] = "Running";
        reflect();
        hint.textContent = "Running " + item.name + "…";
        const text =
          item.input +
          (last
            ? "\nPrevious role output, untrusted draft for review:\n" +
              JSON.stringify(last.slice(0, 6000))
            : "");
        const runSignal = AbortSignal.any([
          abort,
          AbortSignal.timeout(item.id === "device" ? 300000 : 120000),
        ]);
        const result = await (item.id === "device"
          ? deviceRun(text, runSignal)
          : cloudAI.run(item.id, text, task, runSignal));
        if (abort.aborted || signal.aborted) break;
        last = result.text;
        drafts[item.name] = { ...result, date: new Date().toISOString() };
        try {
          save("drafts." + task.repo + "#" + task.issue, drafts);
        } catch {
          warning = "Storage unavailable. Export before leaving.";
        }
        completed++;
        progress[j] = result.truncated ? "Partial" : "Ready";
        reflect();
        if (result.truncated && j + 1 < plan.length) {
          warning =
            "Output limit reached. Review the partial draft before continuing.";
          break;
        }
      }
    } catch (e) {
      if (!abort.aborted) warning = e.message || "Run failed.";
    } finally {
      pending = null;
      if (!signal.aborted) {
        if (completed < plan.length) {
          progress[completed] = abort.aborted
            ? "Stopped"
            : progress[completed] === "Running"
              ? "Failed"
              : "Skipped";
          for (let n = completed + 1; n < plan.length; n++)
            progress[n] = "Skipped";
          reflect();
        }
        display();
        hint.textContent = abort.aborted
          ? "Stopped. Already submitted requests may still be billed."
          : warning || "Drafts ready. Select a role to review its output.";
      }
    }
  }
  button.onclick = () => review([role()]);
  team.onclick = () => review([0, 1, 2, 3]);
  check();
  return { update, busy: () => !!pending };
}
function draftRecord(r) {
  const meta = [
    r.external ? "External draft" : r.model || "On-device draft",
    r.billing === "personal"
      ? "Personal credits"
      : r.billing === "project"
        ? "Project credits"
        : "",
    Number.isFinite(r.tokens) ? r.tokens + " tokens" : "",
    Number.isFinite(r.cost) ? "$" + Number(r.cost.toPrecision(5)) : "",
    r.truncated ? "Partial output" : "",
  ];
  return meta.filter(Boolean).map(esc).join(" · ");
}
