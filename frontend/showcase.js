const previewSrc = (p) =>
  root + "repo-media/cards/" + p.name.replace("/", "--") + ".png";
const previewImage = (p) =>
  `<img src="${previewSrc(p)}" loading="lazy" width="1200" height="600" alt="GitHub repository preview for ${esc(p.name)}">`;
const repoPreview = (p) => a(detail(p), previewImage(p), "repoShot");
document.addEventListener(
  "error",
  (event) => {
    const img = event.target;
    if (
      img instanceof HTMLImageElement &&
      img.closest(".repoShot,.repoLink") &&
      !img.dataset.fallback
    ) {
      img.dataset.fallback = "1";
      img.src = root + "assets/todozzy.png";
      img.alt = "Todozzy";
      img.style.objectFit = "contain";
      img.style.background = "#fec018";
    }
  },
  true,
);
const gitLogo = `<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.1.82-.26.82-.58v-2.23c-3.34.72-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.21.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49 1 .11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.33 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.56 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18a4.61 4.61 0 0 1 1.24 3.22c0 4.61-2.8 5.62-5.48 5.92.43.37.81 1.1.81 2.23v3.28c0 .32.22.69.83.57A12 12 0 0 0 12 .3Z"/></svg>`;
function showcase() {
  return `<section class="wrap gallery" id="showcase" aria-label="GitHub showcase">
 <div class="row showcaseTitle"><h2>${gitLogo} GitHub showcase</h2><div class="actions">${a("requests", "Developer requests " + icon("arrow-right", 16), "inline")}<a href="${url("explore")}" class="btn mini desktopDirectory">Explore all projects ${icon("arrow-right", 15)}</a>${cta("explore", "All projects", "arrow-right", "mini mobileDirectory")}</div></div>
 <div class="stage"><div class="spotlight"><div class="row spotlightBar"><div><button data-tab="repo" aria-pressed="true">Repository</button><button data-tab="commits" aria-pressed="false">Commits</button></div><button id="cycle" aria-label="Pause showcase">Pause</button></div><div id="spotlightBody"></div></div><aside class="upnext"><div class="row">${label("Keep exploring")}<div class="actions"><span id="position"></span><button aria-label="Previous repository" data-step="-1" class="square">${icon("chevron-left")}</button><button aria-label="Next repository" data-step="1" class="square">${icon("chevron-right")}</button></div></div><div id="nextTwo"></div><div class="researchLink">${a("workbench", icon("bot", 22) + " Open AI workbench " + icon("arrow-right"), "inline")}</div></aside></div>
 </section>`;
}
function commitsFor(p, limit = 8) {
  const list = (activity.repos[p.name] || []).slice(0, limit);
  return (
    list
      .map(
        (c) =>
          `<a class="commit" href="${gh(p)}/commit/${enc(c.sha)}" target="_blank" rel="noopener noreferrer"><code>${esc(c.sha.slice(0, 7))}</code><span>${esc(c.title)}</span><small>${day(c.date)}</small></a>`,
      )
      .join("") || ext(gh(p) + "/commits", "View commits on GitHub")
  );
}
function bindShowcase() {
  const seeds = [
    "ZcashFoundation/zebra",
    "zingolabs/zaino",
    "zcash/zips",
    "zcash/zcash-swift-wallet-sdk",
    "ZecHub/zechub",
    "zcash/librustzcash",
  ];
  const order = [
    ...new Set([
      ...seeds.map((s) => projects.find((p) => p.name === s)).filter(Boolean),
      ...projects,
    ]),
  ];
  let idx = 0,
    tab = "repo",
    auto = !matchMedia("(prefers-reduced-motion: reduce)").matches,
    visible = false,
    timer;
  const at = (n) => order[(n + order.length) % order.length],
    gallery = $("#showcase");
  function draw() {
    const p = at(idx);
    const taskLink = gallery.querySelector(".researchLink a");
    taskLink.href = url(link("workbench", p, p.issues[0]?.num));
    $("#position").textContent =
      String(idx + 1).padStart(2, "0") + " / " + order.length;
    $("#spotlightBody").innerHTML =
      `<div class="mainShot">${tab === "repo" ? ext(gh(p), previewImage(p), "repoLink") : `<div class="commitList">${label("Recent commits · " + day(activity.checked))}${commitsFor(p, 5)}</div>`}</div><div class="caption"><div>${label(p.group + " · " + (p.lang || "GitHub"))}<h3>${esc(p.name.split("/")[1])}</h3><p>${esc(p.issues[0].title)}</p></div>${cta(detail(p), "Explore project", "arrow-right", "mini")}</div>`;
    $("#nextTwo").innerHTML = [1, 2]
      .map((n) => {
        const r = at(idx + n);
        return `<button class="peek" data-jump="${n}"><span class="row">${repoID(r)}${icon("arrow-up-right", 20)}</span><span class="blurb">${esc(r.desc || r.issues[0].title)}</span><span class="tags"><span class="tag ${r.group}">${r.group}</span><small>${esc(r.lang || "GitHub")}</small>${star(r)}</span></button>`;
      })
      .join("");
  }
  function schedule() {
    clearInterval(timer);
    $("#cycle").innerHTML = auto ? "Ⅱ &nbsp; Pause" : "▷ &nbsp; Play";
    $("#cycle").setAttribute(
      "aria-label",
      (auto ? "Pause" : "Play") + " showcase",
    );
    if (auto && visible && !document.hidden)
      timer = setInterval(() => {
        if (
          (matchMedia("(hover: hover)").matches &&
            gallery.matches(":hover") &&
            document.activeElement.id !== "cycle") ||
          (gallery.contains(document.activeElement) &&
            document.activeElement.id !== "cycle")
        )
          return;
        idx = (idx + 1) % order.length;
        draw();
      }, 11000);
  }
  function setTab(next) {
    tab = next;
    $$("[data-tab]").forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.tab === tab),
    );
  }
  gallery.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "cycle") {
      auto = !auto;
      schedule();
      return;
    }
    auto = false;
    schedule();
    if (b.dataset.tab) setTab(b.dataset.tab);
    if (b.dataset.jump || b.dataset.step) {
      idx =
        (idx + Number(b.dataset.jump || b.dataset.step) + order.length) %
        order.length;
      if (b.dataset.jump) setTab("repo");
    }
    draw();
  };
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    schedule();
  }).observe(gallery);
  document.addEventListener("visibilitychange", schedule);
  draw();
  schedule();
}
