const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const { root, route, project } = document.documentElement.dataset,
  params = new URLSearchParams(location.search);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const enc = encodeURIComponent;
const day = (v) =>
  v
    ? new Date(v).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      })
    : "Unknown";
const url = (s) =>
  root + (s ? s.replace(/^([^?#]*[^/?#])(?=[?#]|$)/, "$1/") : "");
const icon = (id, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true">${icons[id] || ""}</svg>`;
const xlogo =
  '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2h3.3l-7.28 8.32L23.48 22h-6.7l-5.25-6.87L5.52 22H2.2l7.79-8.9L1.78 2h6.87l4.75 6.28L18.9 2ZM17.74 19.95h1.85L7.64 3.95H5.66z"/></svg>';
const ext = (href, label, cls = "inline") =>
  `<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${esc(href)}">${label} ${icon("arrow-up-right", 16)}</a>`;
const a = (to, label, cls = "") =>
  `<a class="${cls}" href="${url(to)}">${label}</a>`;
const cta = (to, label, ico = "arrow-right", cls = "black") =>
  a(to, label + " " + icon(ico), "btn " + cls);
const gh = (p) => "https://github.com/" + p.name;
const detail = (p) => "project/" + p.name;
const link = (page, p, num) =>
  page + "?repo=" + enc(p.name) + (num ? "&issue=" + num : "");
const label = (s) => `<span class="eyebrow">${s}</span>`;
const panel = (title, body, extra = "") =>
  `<section class="panel ${extra}"><h2>${title}</h2>${body}</section>`;
const intro = (tag, title, text, actions = "") =>
  `<div class="intro"><div class="wrap"><div class="introCopy">${label(tag)}<h1>${title}</h1><p>${text}</p>${actions ? '<div class="actions">' + actions + "</div>" : ""}</div><div class="sticker" aria-hidden="true"><div>${icon({ launch: "rocket", explore: "search", project: "git-branch", docs: "book-open", developers: "code-xml", agents: "bot", work: "git-merge", outreach: "mail", claim: "coins", proposals: "file-text", rooms: "message-circle", scope: "coins", trending: "zap" }[route] || "folder-git-2", 54)}</div><img width="125" height="125" src="${root}assets/gitZec.png" alt=""><i>&#10035;</i><b>&#10022;</b></div></div></div>`;
const wrap = (content, cls = "") =>
  `<div class="wrap section ${cls}">${content}</div>`;
const blank = (name, text, action = "") =>
  `<div class="blank"><div class="emblem">${icon("inbox", 30)}</div><h3>${name}</h3><p>${text}</p>${action}</div>`;
const faq = (q, ans) =>
  `<details><summary>${q} ${icon("plus")}</summary><div>${ans}</div></details>`;
const select = (id, values, active = "", title = "") =>
  `<select aria-label="${esc(title || id)}" id="${id}" name="${id}">${values.map((v) => `<option ${v === active ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
const input = (key, title, ph = "", value = "", other = "") =>
  `<label>${title}<input id="${key}" name="${key}" placeholder="${esc(ph)}" value="${esc(value)}" ${other}></label>`;
const textArea = (id, title, value = "", other = "") =>
  `<label>${title}<textarea id="${id}" name="${id}" rows="4" ${other}>${esc(value)}</textarea></label>`;
const json = async (path) => {
  const res = await fetch(root + "data/" + path + ".json", {
    cache: "no-cache",
  });
  if (!res.ok) throw Error("Directory not available");
  return res.json();
};
let config,
  catalog,
  projects,
  requests,
  activity,
  avatars,
  provider,
  toastTimer;
const get = (k, fallback = []) => {
  try {
    return JSON.parse(localStorage.getItem("gitzec:" + k)) ?? fallback;
  } catch {
    return fallback;
  }
};
function save(k, data) {
  try {
    localStorage.setItem("gitzec:" + k, JSON.stringify(data));
  } catch (e) {
    toast("Device storage unavailable. Export your work before leaving.");
    throw e;
  }
}
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("on"), 3800);
}
function dialog(title, content) {
  const m = $("#modal");
  m.innerHTML = `<div class="row"><h2>${title}</h2><button class="square" data-close aria-label="Close">${icon("x")}</button></div>${content}`;
  m.showModal();
}
function download(file, obj) {
  const u = URL.createObjectURL(
    new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }),
  );
  const el = document.createElement("a");
  el.download = file + ".json";
  el.href = u;
  el.click();
  setTimeout(() => URL.revokeObjectURL(u), 1500);
}
function brand() {
  return a(
    "",
    `<img src="${root}assets/gitZec.png" alt="" width="44" height="44">GitZec`,
    "brand",
  );
}
const menus = [
  [
    "Discover",
    [
      ["", "Home"],
      ["explore", "Explore projects"],
      ["proposals", "Zcash proposals"],
      ["work", "Work tracker"],
      ["explore#showcase", "GitHub showcase"],
    ],
  ],
  [
    "Coins",
    [
      ["scope", "Project coins"],
      ["launch", "Launch a coin"],
      ["trending", "Trending"],
      ["launches", "Launch history"],
    ],
  ],
  [
    "Agents",
    [
      ["agents", "Agent studio"],
      ["agents/research", "Research workspace"],
      ["rooms", "Project rooms"],
    ],
  ],
  [
    "Developers",
    [
      ["developers", "List your project"],
      ["requests", "Developer requests"],
      ["claim", "Creator claims"],
      ["outreach", "Developer emails"],
    ],
  ],
  [
    "Docs",
    [
      ["docs", "Documentation"],
      ["how-it-works", "How it works"],
      ["docs#fees", "Fee policy"],
      ["docs#verify", "Verification"],
    ],
  ],
];
function navigation() {
  const ca =
    config.ca && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(config.ca)
      ? config.ca
      : null;
  const social = /^https:\/\/x\.com\/\w{1,15}$/.test(config.x)
    ? `<a href="${config.x}" target="_blank" rel="noopener" class="social" aria-label="GitZec on X">${xlogo}</a>`
    : `<span class="social" title="X account to be announced" aria-label="X account to be announced">${xlogo}</span>`;
  const nav = menus
    .map(
      ([name, items]) =>
        `<div class="menu"><button class="navtoggle ${items.some(([s]) => s === route) ? "current" : ""}" aria-expanded="false">${name} ${icon("chevron-down", 14)}</button><div class="drop">${items.map(([s, l]) => a(s, l)).join("")}</div></div>`,
    )
    .join("");
  $("#header").innerHTML =
    `<div class="wrap top">${brand()}<nav id="nav">${nav}</nav><div class="tools">${ca ? `<button class="ca" title="Copy ${ca}" data-copy="${ca}">CA • ${ca.slice(0, 4)}…${ca.slice(-4)} ${icon("copy", 14)}</button>` : '<span class="ca">CA: TBA</span>'}${social}<button id="wallet" aria-label="Connect wallet" class="btn black">${icon("wallet")} <span>Connect wallet</span></button><button id="hamburger" aria-label="Navigation" aria-expanded="false">${icon("menu", 25)}</button></div></div>`;
  $("footer").innerHTML =
    `<div class="wrap"><div class="footgrid"><div>${brand()}<p>Community funding for open-source Zcash work.</p>${social} ${ext("https://github.com/cianmanrun/gitzec", "GitHub")}</div>${menus.map(([n, items]) => `<div><strong>${n}</strong>${items.map(([s, l]) => a(s, l)).join("")}</div>`).join("")}</div><div class="fine">© ${new Date().getFullYear()} GitZec &nbsp; · &nbsp; Independent of Zcash, the Zcash Foundation and the listed developers. Listing a repository does not imply endorsement. &nbsp; ${a("docs#privacy", "Privacy & risks", "inline")}</div></div>`;
  $("#hamburger").onclick = (e) =>
    e.currentTarget.setAttribute(
      "aria-expanded",
      $("#nav").classList.toggle("open"),
    );
  $("#wallet").onclick = wallet;
}
async function wallet() {
  if (provider?.publicKey) {
    dialog(
      "Connected wallet",
      `<p class="break">${esc(provider.publicKey.toString())}</p><button class="btn" id="disconnect">Disconnect</button>`,
    );
    $("#disconnect").onclick = async () => {
      try {
        await provider.disconnect();
      } finally {
        resetWallet();
        $("#modal").close();
      }
    };
    return;
  }
  const choices = [
    [
      "Phantom",
      window.phantom?.solana || (window.solana?.isPhantom && window.solana),
      "https://phantom.com/",
    ],
    ["Solflare", window.solflare, "https://solflare.com/"],
    [
      "Backpack",
      window.backpack?.solana || window.backpack,
      "https://backpack.app/",
    ],
    ["OKX", window.okxwallet?.solana, "https://www.okx.com/web3"],
  ];
  dialog(
    "Connect wallet",
    `<p>Connect a Solana wallet to see your public address. This step requests no transfer or signature. Drafts stay on this device.</p>${choices.map(([n, w, href], i) => (w?.connect ? `<button class="choice" data-wallet="${i}">${n} <small>Connect</small></button>` : ext(href, n + " <small>Get wallet</small>", "choice"))).join("")}<p id="walletError" role="status"></p>`,
  );
  $$("[data-wallet]").forEach(
    (el) =>
      (el.onclick = async () => {
        const w = choices[el.dataset.wallet][1];
        el.disabled = true;
        try {
          const result = await w.connect(),
            pk = (result?.publicKey || w.publicKey)?.toString();
          if (!pk) throw Error();
          provider = w;
          $("#wallet span").textContent = pk.slice(0, 4) + "…" + pk.slice(-4);
          w.once?.("disconnect", resetWallet);
          w.once?.("accountChanged", resetWallet);
          $("#modal").close();
        } catch {
          if ($("#walletError"))
            $("#walletError").textContent =
              "Connection declined or unavailable. Check the extension and retry.";
        } finally {
          el.disabled = false;
        }
      }),
  );
}
function resetWallet() {
  provider = null;
  $("#wallet span").textContent = "Connect wallet";
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("button,a"),
    toggle = t?.classList.contains("navtoggle");
  $$(".navtoggle").forEach((n) =>
    n.setAttribute(
      "aria-expanded",
      toggle && t === n && n.getAttribute("aria-expanded") !== "true",
    ),
  );
  if (!e.target.closest("#header")) {
    $("#nav")?.classList.remove("open");
    $("#hamburger")?.setAttribute("aria-expanded", "false");
  }
  if (t?.hasAttribute("data-close")) $("#modal").close();
  if (t?.dataset.copy)
    navigator.clipboard
      .writeText(t.dataset.copy)
      .then(() => toast("Copied"))
      .catch(() => toast("Clipboard unavailable"));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    $$(".navtoggle,#hamburger").forEach((n) =>
      n.setAttribute("aria-expanded", "false"),
    );
    $("#nav")?.classList.remove("open");
  }
});
