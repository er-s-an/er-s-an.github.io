# Caesar / 谢佳辰 / Jiachen Xie — Personal Studio

Personal website at **https://er-s-an.github.io/**.

Jiachen Xie (Caesar / 谢佳辰) is CTO of [MAKEBOOK](https://makebook.xyz) and leads smart contract and platform engineering. MAKEBOOK is raising an angel round for trade fulfilment and settlement infrastructure for platforms and AI agents.

The homepage introduces Caesar through his work, articles and a carousel of career highlights. Fundraising details belong in the MAKEBOOK project and the contact section.

The cobalt blue, chrome signature and typography carry through to the bilingual share cards. The brand carousel initializes only when it enters the viewport. Deep links skip the intro, which otherwise plays once per tab when session storage is available. Syne and Space Grotesk are bundled under the SIL Open Font License in `assets/fonts/`.

## Run locally

```sh
python3 build-locales.py
python3 -m http.server 53905 --bind 127.0.0.1
```

Open `http://127.0.0.1:53905`. GitHub Pages publishes the root of `main`.

## Check

```sh
node --test check.mjs
```

Homepage content lives in `index.html`. Bilingual case-study content lives in `case-studies.json`, rendered through `case-study-template.html`. Images are local files in `assets/case-studies/`. The continuous silhouette and reflective shading use native WebGL2 in `liquid-metal.js`, with the original SVG logos as a fallback. `script.js` controls the intro, brand carousel and section transitions. System reduced motion skips the intro and autoplay; the global pause control stops all decorative motion. Scrolling never gets intercepted. Content remains readable without JavaScript. All internships are completed. The November 2026 engineering CV documents an earlier iteration of MAKEBOOK. Brand source attribution is in `assets/brands/SOURCES.md`.

## GitHub stars

When the open-source section approaches the viewport, `github-stars.js` sends a single anonymous GitHub repository search for the repositories named by the stargazer links. It caches a complete set of counts for an hour. Hidden tabs and offscreen sections defer refreshes. Incomplete responses, timeouts and rate limits retain the last complete set and its timestamp. No token or build-time network access is needed.

For a new contribution, use the canonical GitHub repository name in its stargazer URL. Keep the `<data>` value and formatted text in `index.html` as the no-JavaScript fallback. When refreshing that fallback, update all the counts together and date the `oss.snapshot` note in both `index.html` and `i18n.js`. The contributor ranking has its own date and is independent of stars.

## Search and writing

Press Cmd+K or Ctrl+K on the home page or select the search icon. The search uses the page and its translations, including the collapsed open-source projects. Queries stay in the browser. The project contact link opens a draft with the angel round in the subject. The general contact address has no preset subject.

Keep external reviews newest first in `index.html`. Each article needs a stable ID, date, author, original headline, source link and bilingual summary. Update the latest link in the hero and the two hand-authored research pages as appropriate. The generator uses the archive to build `writing.xml` with Chinese summaries. Only run the following extra step for new or changed links. It uses ReportLab and Pillow during authoring. The site and the regular build require neither package.

```sh
python3 build-locales.py
python3 prepare-qr.py
node --test check.mjs
```

Keep the local QR codes in `assets/qr/` alongside the feed. Scan each new code and check the original URL. Article links and RSS work without JavaScript.

## Project essays

The bilingual MAKEBOOK essay lives in `blog-posts.json`. The build renders both local article URLs using `post-template.html`, including each article’s author, language links and BlogPosting data. Its Chinese entry is included in the RSS feed alongside the three external reviews. Only the external reviews need QR codes. Update the essay date and its homepage date together if the publication date changes. Check the localized share cards and all links from the project, writing and research pages when changing the headline.

## Languages

English is available at **[/en/](https://er-s-an.github.io/en/)** and Simplified Chinese at **[/zh/](https://er-s-an.github.io/zh/)**. Both pages contain their complete content and metadata in the initial HTML. The header links work without JavaScript. With JavaScript, switching is immediate and preserves the visible section, selected brand and motion setting.

The root URL follows the saved or browser language. Explicit language paths take priority over those preferences. Legacy `?lang=en` and `?lang=zh` links still work and normalize to the language path while preserving section anchors and other query parameters. English copy lives in `index.html`; Chinese copy and the small language controller live in `i18n.js`. The public CV is an English PDF.

After editing the homepage or case-study sources, run `python3 build-locales.py` and include the generated `en/index.html`, `zh/index.html`, `en/work/`, `zh/work/`, `robots.txt` and `sitemap.xml` with the source. The generator checks translation coverage, balanced markup, unresolved template tokens and local links. It embeds the original English strings in the Chinese page so instant switching restores the English markup correctly. Case pages contain their complete content in the initial HTML and need no JavaScript. There are no build dependencies to install.

## Search metadata

Every public page has a canonical URL, reciprocal `hreflang` links and localized metadata. Homepages and research portfolios use `ProfilePage` and `Person` structured data. Case pages include breadcrumbs and software-source metadata. The root is the `x-default` entry and canonicals to English. The twelve sitemap URLs include `/en/`, `/zh/`, `/en/research-engineering/`, `/zh/research-engineering/`, and both language versions of `/blog/makebook/`, `/work/section9/`, `/work/kanshan/` and `/work/rag-anything-ingestion/`. Check indexing and search performance in an owner-verified Search Console property.

## Metal assets

`assets/metal/` contains precomputed distance fields, keeping distance calculations off the loading path. To regenerate after changing a source logo, run `node prepare-metal.mjs` in an environment with Sharp available. Sharp is an offline authoring tool; the website has no package or CDN dependencies. The renderer caps pixel density and total pixels, stops outside the viewport or in background tabs, and falls back to the original marks if WebGL is unavailable.
