const sidebarIcons = ["search", "coins", "bot", "code-xml", "book-open"];
function sidebar(ca, social, githubLink) {
  const current =
    route === "project"
      ? "explore"
      : route === "agents/automatic"
        ? "agents"
        : route;
  const menusHTML = menus
    .map(([name, items], i) => {
      const active = items.some(([s]) => s === current);
      return `<div class="navSection"><button class="sectionBtn" aria-expanded="${active}" aria-controls="menu${i}">${icon(sidebarIcons[i], 20)}${name}${icon("chevron-down", 15)}</button>
    <div id="menu${i}" class="subnav" ${active ? "" : "hidden"}>${items.map(([to, l]) => `<a href="${url(to)}" ${to === current ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</div></div>`;
    })
    .join("");
  const address = ca
    ? `<button class="ca" title="Copy ${ca}" data-copy="${ca}">CA · ${ca.slice(0, 4)}…${ca.slice(-4)} ${icon("copy", 14)}</button>`
    : '<span class="ca">CA: TBA</span>';
  $("#header").innerHTML =
    `<div class="mobilebar"><button id="hamburger" aria-controls="nav" aria-label="Open navigation" aria-expanded="false">${icon("menu", 24)}</button>${brand()}<div class="mobiletools">${address}${social}<button type="button" aria-label="Connect wallet" id="mobileWallet">${icon("wallet", 18)}</button></div></div>
 <div id="scrim" hidden></div>
 <nav id="nav" aria-label="Main navigation">
 <div class="railHead"><div class="row">${brand()}<button id="hideNav" aria-label="Close navigation">${icon("x", 22)}</button></div></div>
 <div class="railLinks">${menusHTML}</div>
 <div class="railEnd">
 ${a("developers", icon("plus") + " List your project", "btn addRepo")}
 <button id="wallet" aria-label="Connect wallet" class="btn black">${icon("wallet")} <span>Connect wallet</span></button><div class="railSocial">${address}${social}${githubLink}</div></div></nav>`;
  const narrow = matchMedia("(max-width: 980px)");
  const nav = $("#nav"),
    toggle = $("#hamburger");
  function drawer(open, focus = true) {
    const show = open && narrow.matches;
    document.body.classList.toggle("drawer", show);
    toggle.setAttribute("aria-expanded", String(show));
    $("#scrim").hidden = !show;
    nav.inert = narrow.matches && !show;
    $$("#main,footer,.mobilebar,.skip").forEach((el) => (el.inert = show));
    if (focus && narrow.matches)
      (show ? $("#hideNav") : toggle).focus({ preventScroll: true });
  }
  drawer(false, false);
  narrow.addEventListener("change", () => drawer(false, false));
  toggle.onclick = () => drawer(true);
  $("#scrim").onclick = $("#hideNav").onclick = () => drawer(false);
  $("#mobileWallet").onclick = wallet;
  nav.addEventListener("click", (e) => {
    const section = e.target.closest(".sectionBtn");
    if (section) {
      const show = section.getAttribute("aria-expanded") !== "true";
      $$(".sectionBtn").forEach((btn) => {
        const active = btn === section && show;
        btn.setAttribute("aria-expanded", String(active));
        btn.nextElementSibling.hidden = !active;
      });
      if (show) section.parentElement.scrollIntoView({ block: "nearest" });
    }
    if (narrow.matches && e.target.closest("a,#wallet")) drawer(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("drawer"))
      drawer(false);
    if (e.key !== "Tab" || !document.body.classList.contains("drawer")) return;
    const nodes = [...nav.querySelectorAll("a,button")].filter(
      (n) => n.offsetWidth,
    );
    if (e.shiftKey && document.activeElement === nodes[0]) {
      e.preventDefault();
      nodes.at(-1).focus();
    } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
      e.preventDefault();
      nodes[0].focus();
    }
  });
}
