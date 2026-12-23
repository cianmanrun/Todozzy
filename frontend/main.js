async function start() {
  [config, catalog, requests, activity, avatars] = await Promise.all(
    ["config", "catalog", "requests", "activity", "avatars"].map(json),
  );
  projects = catalog.projects.slice();
  for (const r of requests)
    if (!projects.some((p) => p.name === r.repo.name)) projects.push(r.repo);
  for (const p of projects)
    p.requests = requests.filter((r) => r.repo.name === p.name);
  navigation();
  const main = $("#main");
  if (["", "explore"].includes(route)) {
    const home = !route,
      rows = projects;
    main.innerHTML =
      (home
        ? hero()
        : intro(
            "Discover",
            "Pick a problem worth solving.",
            `Browse ${projects.reduce((n, p) => n + p.issues.length, 0)} open issues collected from ${projects.length} Zcash repositories. Review the source and choose a concrete next step.`,
            cta("agents/research", "Research workspace", "search") +
              cta("developers", "List your project", "plus", "cream"),
          )) +
      showcase() +
      directory(rows, home) +
      (home ? homeEnd() : process());
    bindShowcase();
    bindDirectory(rows, home);
  } else if (route === "project") main.innerHTML = showProject();
  else if (
    [
      "launch",
      "agents",
      "agents/automatic",
      "agents/research",
      "rooms",
      "developers",
      "work",
    ].includes(route)
  )
    studio();
  else if (route === "requests") requestBoard();
  else community();
  if (route === "project" && projects.some((p) => p.name === project)) {
    bindIssues();
    bindTeam();
  }
  if (location.hash)
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
start().catch((e) => {
  console.error(e);
  $("#main").innerHTML = blank(
    "Could not open this page",
    "Check the connection and try loading again.",
    a("", "Return home", "btn black") +
      ' <button onclick="location.reload()" class="btn cream">Retry</button>',
  );
});
