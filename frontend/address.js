// Only GitHub can supply a CA. The public SSE channel is an invalidation hint.
const addressApi = "https://api.github.com/repos/cianmanrun/Todozzy/contents/mint.json?ref=runtime";
const addressRaw = "https://raw.githubusercontent.com/cianmanrun/Todozzy/runtime/mint.json";
const addressStream = "https://ntfy.sh/todozzy-962605c5c55344330ee8537884a5/sse?since=latest";
function validMint(s) {
  if (typeof s !== "string" || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return false;
  const base58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let value = 0n;
  for (const c of s) value = value * 58n + BigInt(base58.indexOf(c));
  return value > 0n && Math.ceil(value.toString(2).length / 8) + s.match(/^1*/)[0].length === 32;
}
function addressChip(ca) {
  if (!validMint(ca)) return '<span class="ca">CA: TBA</span>';
  return '<button type="button" class="ca" title="Copy ' + ca + '" aria-label="Copy Todozzy contract address ' + ca +
    '" data-copy="' + ca + '">CA · ' + ca.slice(0, 4) + '…' + ca.slice(-4) + ' ' + icon("copy", 14) + '</button>';
}
function watchAddress() {
  let revision = 0, stream, interval, retry, lastHint = 0, lastCheck = 0;
  function apply(data) {
    if (!Number.isSafeInteger(data?.revision) || data.revision <= revision ||
        (data.ca !== null && !validMint(data.ca))) return;
    revision = data.revision;
    document.documentElement.dataset.caRevision = String(revision);
    try { sessionStorage.setItem("todozzy:addressRevision", String(revision)); } catch {}
    if (config.ca === data.ca) return;
    config.ca = data.ca;
    // Leave the drawer, connected wallet, scroll and all form fields intact.
    $$("#header .ca").forEach(el => {
      const focused = el === document.activeElement;
      const parent = el.parentElement;
      el.outerHTML = addressChip(config.ca);
      if (focused) parent.querySelector("button.ca")?.focus({ preventScroll: true });
    });
    const line = $("#officialAddress");
    if (line) {
      line.innerHTML = config.ca
        ? 'Official Solana contract address · <a class="inline break" target="_blank" rel="noopener noreferrer" href="https://solscan.io/token/' + config.ca + '">' + config.ca + '</a> ' + addressChip(config.ca)
        : "The official contract address has not been announced.";
    }
  }
  async function read(api, expected = 0) {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), 4800);
    try {
      const url = expected
        ? "https://raw.githubusercontent.com/cianmanrun/Todozzy/refs/heads/runtime/mint-" + expected + ".json"
        : (api ? addressApi + "&" : addressRaw + "?") + "t=" + Date.now();
      const response = await fetch(url, { cache: "no-store", credentials: "omit",
        referrerPolicy: "no-referrer", signal: controller.signal });
      if (!response.ok) return false;
      const data = await response.json();
      const value = api ? JSON.parse(atob(data.content)) : data;
      if (expected && value?.revision !== expected) return false;
      apply(value);
      return value?.revision === revision && revision > 0;
    } catch { return false; }
    finally { clearTimeout(deadline); }
  }
  async function check(expected = 0) {
    if (document.hidden) return;
    lastCheck = Date.now();
    if (expected && await read(false, expected)) return;
    if (!(await read(true))) await read(false);
    if (expected > revision && !document.hidden) {
      clearTimeout(retry);
      retry = setTimeout(() => { if (expected > revision && !document.hidden) read(false, expected); }, 1500);
    }
  }
  function listen() {
    if (document.hidden || interval) return;
    let cached = "";
    try { cached = sessionStorage.getItem("todozzy:addressRevision") || ""; } catch {}
    if (/^[0-9]{13}$/.test(cached) && Number(cached) > revision) read(false, Number(cached));
    check();
    // Avoid spending GitHub's unauthenticated API quota on periodic checks.
    interval = setInterval(() => { if (!document.hidden) read(false); }, 30000);
    if (!window.EventSource) return;
    try {
      stream = new EventSource(addressStream);
      stream.onopen = () => {
        if (Date.now() - lastCheck > 4000) check();
      };
      stream.onmessage = e => {
        try {
          const hint = JSON.parse(e.data).message;
          if (!/^[0-9]{13}$/.test(hint) || Number(hint) <= revision ||
              Date.now() - lastHint < 2500) return;
          lastHint = Date.now();
          check(Number(hint));
        } catch { /* Ignore malformed hints. */ }
      };
    } catch { /* Polling remains active. */ }
  }
  function stop() {
    clearTimeout(retry);
    clearInterval(interval);
    interval = null;
    stream?.close();
    stream = null;
  }
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : listen());
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", listen);
  window.addEventListener("online", () => { stop(); listen(); });
  listen();
}
