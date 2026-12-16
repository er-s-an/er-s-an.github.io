// Article sharing stays on-device. The original link also works without JS.
(() => {
  const finder = document.querySelector('#finder');
  const reader = document.querySelector('#reader');
  const articles = [...document.querySelectorAll('.writing-copy')];
  if (!finder.showModal) return;
  for (const dialog of [finder, reader]) {
    dialog.querySelector('.dialog-close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }

  function articleActions(article) {
    const link = article.querySelector('h3 a');
    const row = document.createElement('div');
    row.className = 'writing-tools';
    row.innerHTML = `
      <button type="button" aria-haspopup="dialog">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
          <path fill-rule="evenodd" d="M1 1h6v6H1zM3 3v2h2V3zM9 1h6v6H9zM11 3v2h2V3zM1 9h6v6H1zM3 11v2h2v-2zM9 9h2v2H9zm4 0h2v4h-2zm-2 2h2v4h-2zm-2 2h2v2H9zm4 0h2v2h-2z"/>
        </svg><span></span>
      </button>
      <button type="button">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <rect x="7" y="7" width="11" height="11" rx="2"/><path d="M13 4V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h1"/>
        </svg><span aria-live="polite"></span>
      </button>`;
    const [scan, copy] = row.querySelectorAll('button');
    let timer;
    function reset() {
      scan.querySelector('span').textContent = translate('read.scan', 'Scan to read');
      copy.querySelector('span').textContent = translate('read.copy', 'Copy original link');
      copy.classList.remove('copied');
      row.querySelector('input')?.remove();
    }
    reset();
    document.addEventListener('languagechange', reset);
    scan.onclick = () => {
      reader.querySelector('img').src = '/assets/qr/' + article.id + '.png';
      reader.querySelector('h2').textContent = link.firstElementChild.textContent;
      reader.querySelector('a').href = link.href;
      reader.showModal();
    };
    copy.onclick = async () => {
      clearTimeout(timer);
      reset();
      try {
        await navigator.clipboard.writeText(link.href);
        copy.classList.add('copied');
        copy.querySelector('span').textContent = translate('read.copied', 'Copied');
        timer = setTimeout(reset, 2200);
      } catch {
        const manual = document.createElement('input');
        manual.readOnly = true;
        manual.value = link.href;
        manual.setAttribute('aria-label', translate('read.manual', 'Copy this link manually'));
        row.append(manual);
        manual.select();
      }
    };
    article.querySelector('.issue-body').append(row);
  }
  articles.forEach(articleActions);

  const launch = document.querySelector('.find-button');
  const input = finder.querySelector('input');
  const count = finder.querySelector('.find-count');
  const list = finder.querySelector('#hits');
  const clean = value => value.normalize('NFKC').toLowerCase().replace(/[\s.\-_/]+/g, '');
  const language = () => document.documentElement.lang === 'zh-Hans' ? 'zh' : 'en';
  const label = (en, zh) => language() === 'zh' ? zh : en;
  let entries, selected;
  // Index real headings, their translations and the currently rendered text.
  function index() {
    const result = [];
    function add(node, title, kind, aliases = '', url = '#' + node.id) {
      const terms = localizedNodes.filter(item => !item.attribute && node.contains(item.element))
        .map(item => item.english + ' ' + chineseCopy[item.key]).join(' ').replace(/<[^>]*>/g, ' ');
      result.push({ title, kind, url, text: clean([title, kind, node.id, aliases, node.textContent, terms].join(' ')) });
    }
    const byId = id => document.getElementById(id);
    const heading = node => node.querySelector('h3, h2').innerText.replace(/\s+/g, ' ').replace('↗', '').trim();
    add(byId('makebook'), 'MAKEBOOK', label('Venture', '创业项目'), 'angel round 天使轮 融资');
    add(byId('contact'), label('Get in touch', '联系我'), label('Contact', '联系'), 'email 邮件 angel round 天使轮 融资');
    const essay = byId('makebook-essay');
    add(essay, heading(essay), label('Writing', '文章'), 'MAKEBOOK blog 博客 BP 天使轮 融资 履约 结算 人工智能 跨境贸易 个人 Agent 办公 Agent Agent Trading Agentic Commerce Bites 供应商', essay.querySelector('a').href);
    for (const article of articles) add(article, heading(article), label('Writing', '文章'), 'writing 文章');
    const research = document.querySelector('[data-i18n="research.profile"] a');
    add(research, research.textContent.replace('↗','').trim(), label('Portfolio', '作品集'), 'Agent evaluation 研究工程', research.href);
    const cv = document.querySelector('[data-i18n="cv.public"]');
    add(cv, label('Jiachen Xie · CV', '谢佳辰 · 简历'), 'PDF', '简历 resume cv', cv.href);
    for (const [selector, en, zh] of [
      ['.project-row', 'Project', '作品'], ['.contribution', 'Open source', '开源'],
      ['#experience article', 'Experience', '经历'], ['.team-award, #award .award-copy', 'Award', '获奖'],
      ['#about', 'About', '关于我']
    ]) {
      for (const node of document.querySelectorAll(selector)) {
        add(node, heading(node), label(en, zh), en + ' ' + zh, '#' + (node.id || 'award'));
      }
    }
    return result;
  }

  function select(position) {
    if (!list.childElementCount) return;
    list.children[selected]?.setAttribute('aria-selected', 'false');
    selected = (position + list.childElementCount) % list.childElementCount;
    const item = list.children[selected];
    item.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', item.id);
    item.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
  function render() {
    const terms = input.value.trim().split(/\s+/).map(clean).filter(Boolean);
    const hits = terms.length
      ? entries.filter(item => terms.every(term => item.text.includes(term)))
        .sort((a, b) => Number(clean(b.title).includes(terms[0])) - Number(clean(a.title).includes(terms[0])))
      : entries.slice(0, 8);
    list.replaceChildren();
    input.removeAttribute('aria-activedescendant');
    count.textContent = !terms.length ? translate('search.popular', 'Quick links')
      : hits.length ? hits.length + ' ' + translate('search.results', 'results')
      : translate('search.empty', 'No results. Try MAKEBOOK, M4 or RAG.');
    hits.forEach(({ title, kind, url }, i) => {
      const item = document.createElement('a');
      item.id = 'hit-' + i;
      item.href = url;
      item.tabIndex = -1;
      item.setAttribute('role', 'option');
      item.textContent = title;
      const badge = document.createElement('small');
      badge.textContent = kind;
      item.append(badge);
      item.onpointermove = () => { if (selected !== i) select(i); };
      item.onclick = event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        finder.close();
        if (!url.startsWith('#')) return;
        const target = document.getElementById(url.slice(1));
        const deck = target.closest('details');
        if (deck) deck.open = true;
        if (!target.matches('a')) target.tabIndex = -1;
        target.focus({ preventScroll: true });
      };
      list.append(item);
    });
    select(0);
  }
  function openSearch() {
    entries = index();
    input.placeholder = input.getAttribute('aria-label');
    input.value = '';
    finder.showModal();
    render();
    input.focus();
  }
  launch.hidden = false;
  launch.onclick = openSearch;
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) launch.querySelector('kbd').textContent = 'Ctrl K';
  input.addEventListener('input', render);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      list.children[selected]?.click();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      select(selected + (event.key === 'ArrowDown' ? 1 : -1));
    }
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || reader.open || finder.open || event.target.closest('input,textarea,[contenteditable]')) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
  });
})();
