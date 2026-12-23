(() => {
  const nativeFetch = window.fetch.bind(window);
  const siteRoot = '/gitzec';
  const withSiteRoot = (value) => {
    if (typeof value !== 'string') return value;
    if (
      value.startsWith('/_next/') ||
      value.startsWith('/fonts/') ||
      value.startsWith('/repo-media/') ||
      value === '/githook-logo.png' ||
      value === '/hatch-icon.svg' ||
      /^\/(?:agents|claim|docs|explore|how-it-works|launch|launches|outreach|project|rooms|scope|trending)(?:[/?#]|$)/.test(value) ||
      value === '/'
    ) {
      return siteRoot + value;
    }
    return value;
  };

  const nativeSetAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function setAttribute(name, value) {
    const nextValue = name === 'src' || name === 'href' || name === 'poster' ? withSiteRoot(value) : value;
    return nativeSetAttribute.call(this, name, nextValue);
  };

  for (const [prototype, property] of [
    [HTMLScriptElement.prototype, 'src'],
    [HTMLLinkElement.prototype, 'href'],
    [HTMLImageElement.prototype, 'src'],
    [HTMLVideoElement.prototype, 'poster'],
    [HTMLMediaElement.prototype, 'src'],
  ]) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, property);
    if (!descriptor?.get || !descriptor?.set) continue;
    Object.defineProperty(prototype, property, {
      configurable: descriptor.configurable,
      enumerable: descriptor.enumerable,
      get: descriptor.get,
      set(value) {
        descriptor.set.call(this, withSiteRoot(value));
      },
    });
  }

  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = event.target.closest?.('a[href]');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;

      const routeRoots = [
        'agents', 'claim', 'docs', 'explore', 'how-it-works', 'launch',
        'launches', 'outreach', 'project', 'rooms', 'scope', 'trending',
      ];
      if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
      let pathname = url.pathname;
      const firstSegment = pathname.split('/').filter(Boolean)[0];
      if (pathname === '/' || routeRoots.includes(firstSegment)) {
        pathname = siteRoot + (pathname === '/' ? '/' : pathname);
      }
      if (!pathname.startsWith(siteRoot + '/')) return;

      const finalSegment = pathname.split('/').filter(Boolean).at(-1) || '';
      if (!pathname.endsWith('/') && !finalSegment.includes('.')) pathname += '/';

      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.assign(pathname + url.search + url.hash);
    },
    true,
  );

  // Single source of truth for the official contract announcement.
  // Replace only this value after the token is published.
  const GITHOOK_CA = 'TBA';
  const installContractBar = () => {
    const header = document.querySelector('.sr-header');
    if (!header || document.querySelector('.githook-ca-bar')) return;

    const published = GITHOOK_CA !== 'TBA';
    const bar = document.createElement('section');
    bar.className = 'githook-ca-bar';
    bar.setAttribute('aria-label', 'Official Githook contract address');

    const inner = document.createElement('div');
    inner.className = 'githook-ca-inner sr-shell';

    const label = document.createElement('span');
    label.className = 'githook-ca-label';
    label.innerHTML = '<i aria-hidden="true"></i> OFFICIAL CA';

    const value = document.createElement('code');
    value.className = 'githook-ca-value';
    value.textContent = GITHOOK_CA;

    const status = document.createElement('span');
    status.className = 'githook-ca-status';
    status.textContent = published ? 'Verified official address' : 'Not published yet';

    const copy = document.createElement('button');
    copy.className = 'githook-ca-copy';
    copy.type = 'button';
    copy.disabled = !published;
    copy.textContent = published ? 'Copy CA' : 'Coming soon';
    if (published) {
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(GITHOOK_CA);
          copy.textContent = 'Copied';
          window.setTimeout(() => { copy.textContent = 'Copy CA'; }, 1800);
        } catch {
          copy.textContent = 'Select CA above';
        }
      });
    }

    inner.append(label, value, status, copy);
    bar.append(inner);
    header.insertAdjacentElement('afterend', bar);
  };

  window.setTimeout(installContractBar, 550);
  window.setTimeout(installContractBar, 1800);

  const manifestReady = nativeFetch(`${siteRoot}/__api-manifest.json`, {
    cache: 'no-store',
  })
    .then((response) => (response.ok ? response.json() : {}))
    .catch(() => ({}));

  window.fetch = async (input, init) => {
    const requestUrl = new URL(
      typeof input === 'string' || input instanceof URL ? input : input.url,
      window.location.href,
    );
    const isApi =
      requestUrl.pathname === '/api' ||
      requestUrl.pathname.startsWith('/api/') ||
      requestUrl.pathname === `${siteRoot}/api` ||
      requestUrl.pathname.startsWith(`${siteRoot}/api/`);

    if (isApi && requestUrl.origin === location.origin) {
      const unavailable = () => Response.json({error: 'This operation requires the live Githook backend and is unavailable in the archive.'}, {status: 503});
      if ((init?.method || input?.method || 'GET').toUpperCase() !== 'GET') return unavailable();
      const manifest = await manifestReady;
      const pathname = requestUrl.pathname.startsWith(siteRoot)
        ? requestUrl.pathname
        : siteRoot + requestUrl.pathname;
      const key = pathname.slice(siteRoot.length);
      const exactKey = key + requestUrl.search;
      if (!manifest[exactKey] && key === '/api/scan' && requestUrl.searchParams.has('query')) {
        const query = requestUrl.searchParams.get('query').trim().toLowerCase();
        const sources = Object.keys(manifest).filter(k => k.startsWith('/api/scan?view=page') || k === key);
        const projects = new Map();
        let meta = {};
        for (const source of sources) {
          const result = await nativeFetch(siteRoot + manifest[source], init);
          if (!result.ok) continue;
          const data = await result.json();
          if (!meta.scannedAt) meta = {scannedAt: data.scannedAt, source: data.source, warning: data.warning};
          for (const project of data.projects || []) {
            const name = project.fullName.toLowerCase();
            if ((query.includes('/') ? name === query : name.includes(query)) && !projects.has(name)) projects.set(name, project);
          }
          if (query.includes('/') && projects.size) break;
        }
        return Response.json({...meta, projects: [...projects.values()]});
      }
      const responsePath = manifest[exactKey] || manifest[key];
      if (responsePath) return nativeFetch(siteRoot + responsePath, init);
      if (key === '/api/project-images' || key === '/api/project-previews') {
        const repo = requestUrl.searchParams.get('repo');
        if (!repo || !repo.includes('/')) return unavailable();
        const scan = await window.fetch('/api/scan?query=' + encodeURIComponent(repo), {signal: init?.signal});
        const project = (await scan.json()).projects?.find(x => x.fullName.toLowerCase() === repo.toLowerCase());
        if (!project) return unavailable();
        const previews = (project.previews || []).map(item => ({
          ...item, src: withSiteRoot(item.src), poster: withSiteRoot(item.poster),
          sourceUrl: item.sourceUrl || item.originalUrl || project.htmlUrl
        }));
        if (key === '/api/project-previews') return Response.json({previews});
        const images = previews.map(item => ({
          url: item.type === 'video' ? item.poster : item.src, label: item.label,
          source: 'Discover', kind: item.kind, fromDiscover: true
        })).filter(image => image.url);
        return Response.json({images});
      }

      if ((init?.method || 'GET').toUpperCase() === 'GET') {
        const fallback =
          pathname === `${siteRoot}/api/hatch/rooms`
            ? { rooms: [] }
            : pathname === `${siteRoot}/api/hatch/catalog`
              ? { models: [], connections: { ai: null } }
              : null;
        if (fallback) {
          return new Response(JSON.stringify(fallback), {
            status: 200,
            headers: { 'content-type': 'application/json; charset=utf-8' },
          });
        }
      }
      return unavailable();
    }

    return nativeFetch(input, init);
  };
})();
