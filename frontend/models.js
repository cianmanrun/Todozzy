// Only identifiers are persisted. Credentials never enter a task, local storage or an export.
const aiModels = [
  ["auto", "Auto"],
  ["device", "On-device model"],
  ["google/gemini-3.5-flash", "Gemini 3.5 Flash"],
  ["google/gemini-3.1-flash-lite", "Gemini 3.1 Flash Lite"],
  ["anthropic/claude-sonnet-4.6", "Claude Sonnet 4.6"],
  ["anthropic/claude-sonnet-5.6", "Claude Sonnet 5.6"],
  ["openai/gpt-5.4-mini", "GPT-5.4 mini"],
  ["openai/gpt-6.2-sol", "GPT-6.2 Sol"],
  ["deepseek/deepseek-v4-flash", "DeepSeek V4 Flash"],
  ["deepseek/deepseek-v4-pro", "DeepSeek V4 Pro"],
  ["qwen/qwen3-coder-next", "Qwen3 Coder Next"],
  ["openrouter/free", "Free models · router selects"],
];
const aiDefaults = [
  "google/gemini-3.5-flash",
  "anthropic/claude-sonnet-4.6",
  "openai/gpt-5.4-mini",
  "deepseek/deepseek-v4-flash",
];
const aiName = (id) => aiModels.find(([k]) => k === id)?.[1] || id;
function modelPrefs() {
  const prefs = get("routing", {});
  return roles.map(([name]) =>
    aiModels.some(([k]) => k === prefs[name]) ? prefs[name] : "auto",
  );
}
function saveModels(values) {
  save(
    "routing",
    Object.fromEntries(roles.map(([name], i) => [name, values[i]])),
  );
}
function modelOptions(selected, index) {
  return aiModels
    .map(
      ([id, title]) =>
        `<option value="${id}" ${selected === id ? "selected" : ""}>${esc(id === "auto" ? "Auto · " + aiName(aiDefaults[index]) : title)}</option>`,
    )
    .join("");
}
function studioModels() {
  const prefs = modelPrefs();
  return `<fieldset class="routing"><legend>AI models by role</legend><p>Auto uses the listed cloud models when connected. Otherwise it uses your browser model if available. Save your choices and run a task in the AI workbench.</p>
 <div class="routeGrid">${roles.map(([name], j) => `<label>${name}<select name="model${name}" data-model-index="${j}">${modelOptions(prefs[j], j)}</select></label>`).join("")}</div>
 <button class="inline" type="button" id="resetModels">Set all to Auto</button>
 <p class="fine">Shortlisting uses GitHub metadata. Model calls only start in the workbench. Cloud models use OpenRouter. On-device models need a compatible browser.</p></fieldset>`;
}
const routerRoot = "https://openrouter.ai/api/v1";
function apiFailure(code) {
  return new Error(
    {
      400: "The provider could not accept this input. Try a shorter excerpt.",
      401: "Access expired or invalid. Reconnect and try again.",
      402: "Insufficient credits or spending limit reached. Check the paying account.",
      403: "This account or model is not permitted.",
      404: "The selected model is unavailable. Choose another model.",
      408: "The provider timed out.",
      413: "Shorten your input and try again.",
      429: "Request limit reached. Wait before retrying.",
      503: "The service or model is unavailable. Try again later.",
    }[code] || "The model service could not complete the request.",
  );
}
async function aiRequest(url, init, signal) {
  let r;
  try {
    r = await fetch(url, {
      ...init,
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal,
    });
  } catch {
    throw new Error(
      "Could not reach the model service. Check your connection.",
    );
  }
  if (!r.ok) throw apiFailure(r.status);
  const data = await r.json().catch(() => null);
  if (!data || data.error) throw apiFailure(Number(data?.error?.code));
  return data;
}
const encodePKCE = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
// A popup returns only an authorization code over a one-use, state-specific channel.
function aiReturn() {
  if (route !== "workbench" || (!params.has("code") && !params.has("error")))
    return false;
  const code = params.get("code"),
    state = params.get("state");
  history.replaceState(null, "", location.pathname);
  document.querySelector("#main").innerHTML =
    '<div class="loading">Return to your Todozzy workbench. You can close this tab.</div>';
  if (code && /^[\w-]{43}$/.test(state || "") && window.BroadcastChannel) {
    const ch = new BroadcastChannel("gitzec-" + state);
    ch.postMessage({ code, state });
    ch.close();
    setTimeout(() => window.close(), 300);
  }
  return true;
}
const cloudAI = (() => {
  let key = "",
    sponsorPass = "",
    stopAuth = null;
  const notify = () => window.dispatchEvent(new Event("ai-access"));
  const stop = () => {
    stopAuth?.();
    stopAuth = null;
  };
  const disconnect = () => {
    stop();
    key = "";
    sponsorPass = "";
    notify();
  };
  window.addEventListener("pagehide", disconnect);
  // The optional project service is fixed at build time. Never accept an endpoint from URL or local storage.
  const sponsorUrl = "";
  const mode = () => (key ? "personal" : sponsorPass ? "project" : "");
  function controls() {
    return `<div class="modelBar"><label>Model for <span id="roleName"></span><select id="roleModel"></select></label><button class="btn cream" id="access"></button></div>
 <div class="fine" id="routeHint"></div>`;
  }
  async function signIn(status, box) {
    stop();
    if (!window.BroadcastChannel || !crypto.subtle) {
      status.textContent = "Use a temporary OpenRouter key in this browser.";
      return;
    }
    const bytes = () => encodePKCE(crypto.getRandomValues(new Uint8Array(32)));
    const verifier = bytes(),
      state = bytes();
    const channel = new BroadcastChannel("gitzec-" + state),
      abort = new AbortController();
    let timeout;
    stopAuth = () => {
      channel.close();
      clearTimeout(timeout);
      abort.abort();
    };
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(verifier),
    );
    if (abort.signal.aborted) return;
    const query = new URLSearchParams({
      callback_url: new URL(url("workbench"), location.href).href,
      state,
      code_challenge: encodePKCE(new Uint8Array(digest)),
      code_challenge_method: "S256",
      limit: "1",
      expiration: "1-hour",
      key_label: "Todozzy workbench",
    });
    const target = "https://openrouter.ai/auth?" + query;
    channel.onmessage = async ({ data }) => {
      if (data?.state !== state || typeof data.code !== "string") return;
      channel.close();
      status.textContent = "Connecting…";
      try {
        const result = await aiRequest(
          routerRoot + "/auth/keys",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code: data.code,
              code_verifier: verifier,
              code_challenge_method: "S256",
            }),
          },
          abort.signal,
        );
        if (abort.signal.aborted) return;
        if (!/^sk-or-\S+$/.test(result.key || "")) throw apiFailure(401);
        key = result.key;
        sponsorPass = "";
        stop();
        box.close();
        notify();
        toast("OpenRouter connected for this page.");
      } catch (e) {
        if (!abort.signal.aborted) status.textContent = e.message;
      }
    };
    timeout = setTimeout(() => {
      status.textContent = "Sign-in expired. Start again.";
      stop();
    }, 300000);
    status.innerHTML = `Finish authorization in the new tab. ${ext(target, "Open sign-in again")}`;
    window.open(target, "_blank", "noopener,noreferrer");
  }
  function connect() {
    const active = mode();
    dialog(
      "Model access",
      `<div class="connectAI"><p>${active ? "This page is using " + (active === "personal" ? "your OpenRouter account." : "project sponsorship.") : "Use your OpenRouter account for cloud models. A wallet is not required."}</p>
   ${
     active
       ? '<button id="forgetAI" class="btn cream">Disconnect</button>'
       : `<button id="signInAI" class="btn black">Connect OpenRouter</button>
   <p class="fine">Suggested key limit $1 for one hour. Check the actual limit and expiry on OpenRouter. This does not start a run.</p>
   <details><summary>Use an OpenRouter API key</summary><p>Create a separate key with a low spending limit. Use only an OpenRouter key, never a wallet secret.</p><form id="keyForm"><label>Temporary key<input autocomplete="off" type="password" id="tempKey" placeholder="sk-or-…" required maxlength="300"></label><button class="btn black">Verify key</button></form></details>
   ${sponsorUrl ? '<details><summary>Project sponsorship</summary><form id="projectForm"><label>Project access code<input type="password" autocomplete="off" id="pass" maxlength="200" required></label><button class="btn cream">Use project access</button></form></details>' : '<p class="fine">Project sponsorship is not active.</p>'}`
   }
   <p role="status" id="accessStatus"></p><p class="fine">Access lasts until you reload, leave or disconnect. Disconnecting clears this page, but does not revoke a provider key. ${ext("https://openrouter.ai/settings/keys", "Manage keys")}</p></div>`,
    );
    const box = $("#modal"),
      status = $("#accessStatus"),
      controller = new AbortController();
    box.addEventListener(
      "close",
      () => {
        controller.abort();
        stop();
        box.replaceChildren();
      },
      { once: true },
    );
    if (active) {
      $("#forgetAI").onclick = () => {
        disconnect();
        box.close();
      };
      return;
    }
    $("#signInAI").onclick = () => signIn(status, box);
    $("#keyForm").onsubmit = async (e) => {
      e.preventDefault();
      stop();
      const field = $("#tempKey"),
        candidate = field.value.trim();
      field.value = "";
      if (!/^sk-or-[\w-]{12,290}$/.test(candidate)) {
        status.textContent = "Enter a valid OpenRouter key.";
        return;
      }
      status.textContent = "Verifying key…";
      const submit = e.currentTarget.querySelector("button");
      submit.disabled = true;
      try {
        const r = await aiRequest(
          routerRoot + "/key",
          { headers: { Authorization: "Bearer " + candidate } },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (!r.data) throw apiFailure(401);
        key = candidate;
        sponsorPass = "";
        box.close();
        notify();
        toast("Access verified.");
      } catch (err) {
        status.textContent = err.message;
      } finally {
        submit.disabled = false;
      }
    };
    if (sponsorUrl)
      $("#projectForm").onsubmit = (e) => {
        e.preventDefault();
        sponsorPass = $("#pass").value.trim();
        key = "";
        box.close();
        notify();
      };
  }
  async function run(id, text, task, signal) {
    if (!mode()) throw apiFailure(401);
    if (!aiModels.slice(2).some(([name]) => name === id)) throw apiFailure(404);
    const personal = !!key;
    const response = await aiRequest(
      personal ? routerRoot + "/chat/completions" : sponsorUrl,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (key || sponsorPass),
        },
        body: JSON.stringify(
          personal
            ? {
                model: id,
                messages: [{ role: "user", content: text }],
                max_tokens: 1800,
                stream: false,
              }
            : { repo: task.repo, issue: task.issue, model: id, prompt: text },
        ),
      },
      signal,
    );
    const answer = response.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim())
      throw new Error(
        "No text returned. The provider may have reached its generation limit.",
      );
    const count = response.usage?.total_tokens,
      cost = response.usage?.cost;
    return {
      text: answer.slice(0, 30000),
      requested: id,
      model: String(response.model || id).slice(0, 128),
      billing: personal ? "personal" : "project",
      tokens: Number.isFinite(count) ? count : null,
      cost: Number.isFinite(cost) ? cost : null,
      truncated:
        answer.length > 30000 || response.choices[0].finish_reason === "length",
    };
  }
  return { controls, connect, mode, run };
})();
