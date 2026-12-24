async function start() {
  [config, catalog, requests, activity, avatars] = await Promise.all(
    ["config", "catalog", "requests", "activity", "avatars"].map(json),
  );
  projects = catalog.projects.slice();
  for (const r of requests)
    if (!projects.some((p) => p.name === r.repo.name)) projects.push(r.repo);
  for (const p of projects) {
    p.requests = requests.filter((r) => r.repo.name === p.name);
    for(const r of p.requests){
      const issue=r.repo.issues[0];
      if(r.sourceIssue && issue && !p.issues.some(i=>i.num===issue.num))p.issues.push(issue);
    }
  }
  // Keep saved room links valid when an issue rotates out of a snapshot.
  const room=get("rooms",{})[params.get("repo")+"#"+params.get("issue")];
  if(room && /^\d+$/.test(room.issue) && ["rooms","workbench","launch"].includes(route)){
    const p=projects.find(p=>p.name===room.repo);
    if(p&&!p.issues.some(i=>String(i.num)===String(room.issue)))p.issues.push({num:Number(room.issue),title:room.task,labels:[]});
  }
  config.ca = null; // Only the separate runtime branch can publish an address.
  navigation();
  watchAddress();
  const main = $("#main");
  if (!route) {
    main.innerHTML = hero() + process() + directory(projects) + homeEnd();
    bindDirectory(projects, true);
    bindFees();
    const mascot = $(".heroArt");
    if (window.WebGL2RenderingContext && !navigator.connection?.saveData) {
      import("./mascot.js")
        .then(({ mount }) => mount(mascot))
        .catch(() => mascot.classList.remove("glReady"));
    }
  } else if (route === "showcase") {
    main.innerHTML = showcase();
    bindShowcase();
  } else if (route === "workbench") {
    workbench();
  } else if (route === "explore") {
    main.innerHTML =
      intro(
        "Discover",
        "Pick a problem worth solving.",
        `Search ${projects.length} Zcash repositories and ${projects.reduce((n, p) => n + p.issues.length, 0)} issues from the GitHub snapshot. Open a project to choose a task or bring your own.`,
        cta("agents/research", "Research workspace", "search") +
          cta("developers", "List your project", "plus", "cream"),
      ) + directory(projects);
    bindDirectory(projects);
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
if (!aiReturn())
  start().catch((e) => {
    console.error(e);
    $("#main").innerHTML = blank(
      "Could not open this page",
      "Check the connection and try loading again.",
      a("", "Return home", "btn black") +
        ' <button onclick="location.reload()" class="btn cream">Retry</button>',
    );
  });
