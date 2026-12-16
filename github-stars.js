// The stargazer links also define the query. One response supplies a single
// dated snapshot for the featured cards and the collapsed list.
(() => {
  const section = document.getElementById('open-source');
  const links = [...section.querySelectorAll('.repo-stars')];
  const repos = links.map(link => link.pathname.split('/').slice(1, 3).join('/'));
  const cacheKey = 'caesar-github-stars-v1';
  const hour = 60 * 60 * 1000;
  const baseline = Date.parse(section.querySelector('.oss-snapshot time').dateTime);
  let snapshot;
  let nearby = false;
  let loading = false;
  let retryAt = 0;
  let timer;

  function complete(data) {
    return Number.isSafeInteger(data?.at) && data.at >= baseline && data.at <= Date.now() &&
      repos.every(repo => Number.isSafeInteger(data.counts?.[repo]) && data.counts[repo] >= 0);
  }

  function render() {
    if (!snapshot) return;
    links.forEach((link, index) => {
      const count = snapshot.counts[repos[index]];
      const data = link.querySelector('data');
      data.value = String(count);
      data.textContent = count.toLocaleString('en-US') + ' stars';
    });
    // The language switch replaces the note's inner markup.
    const time = section.querySelector('.oss-snapshot time');
    const date = new Date(snapshot.at);
    time.dateTime = date.toISOString();
    time.textContent = date.toLocaleString(document.documentElement.lang === 'zh-Hans' ? 'zh-CN' : 'en-GB',
      { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function nextUpdate() {
    return Math.max(retryAt, snapshot ? snapshot.at + hour : 0);
  }

  function schedule() {
    if (!nearby || document.hidden) return;
    timer = setTimeout(refresh, Math.max(0, nextUpdate() - Date.now()));
  }

  async function refresh() {
    clearTimeout(timer);
    if (!nearby || document.hidden || loading) return;
    try {
      const stored = JSON.parse(localStorage.getItem(cacheKey));
      if (complete(stored) && (!snapshot || stored.at > snapshot.at)) {
        snapshot = stored;
        render();
      }
    } catch { /* Storage may be blocked. */ }

    if (nextUpdate() > Date.now()) return schedule();
    loading = true;
    try {
      const params = new URLSearchParams({
        q: repos.map(repo => 'repo:' + repo).join(' '),
        per_page: String(repos.length)
      });
      const response = await fetch('https://api.github.com/search/repositories?' + params, {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) throw new Error('GitHub ' + response.status);
      const { items, incomplete_results } = await response.json();
      const counts = Object.fromEntries(items.map(repo => [repo.full_name, repo.stargazers_count]));
      const result = { at: Date.now(), counts };
      if (incomplete_results || !complete(result)) throw new Error('Incomplete star counts');
      snapshot = result;
      render();
      try { localStorage.setItem(cacheKey, JSON.stringify(result)); } catch { /* In-memory only. */ }
    } catch {
      // Keep the last complete result and its original timestamp.
      retryAt = Date.now() + 10 * 60 * 1000;
    } finally {
      loading = false;
      schedule();
    }
  }

  document.addEventListener('languagechange', render);
  document.addEventListener('visibilitychange', refresh);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting;
      refresh();
    }, { rootMargin: '450px 0px' }).observe(section);
  } else {
    nearby = true;
    refresh();
  }
})();
