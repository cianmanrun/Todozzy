async function start() {
  [config, catalog, archive, avatars] = await Promise.all(
    ["config", "catalog", "archive", "avatars"].map(json),
  );
  projects = catalog.projects;
  navigation();
  const main = $("#main");
  if (["", "explore", "archive"].includes(route)) {
    const arch = route === "archive",
      home = !route,
      rows = arch ? archive : projects;
    main.innerHTML =
      (home
        ? hero()
        : arch
          ? intro(
              "Historical directory",
              "Earlier repositories.",
              "The original collection of public software projects. These snapshots are separate from Zcash funding.",
            )
          : intro(
              "Discover",
              "Pick a problem worth solving.",
              `Browse ${projects.reduce((n, p) => n + p.issues.length, 0)} open issues collected from ${projects.length} Zcash repositories. Review the source and choose a concrete next step.`,
              cta("agents/research", "Research workspace", "search") +
                cta("developers", "Suggest a project", "plus", "cream"),
            )) +
      directory(rows, home, arch) +
      (home ? homeEnd() : process());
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
