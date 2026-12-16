#!/usr/bin/env python3
"""Render both languages from index.html and i18n.js using the standard library."""
import copy
import html
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
BASE = "https://er-s-an.github.io"
PUBLIC_PAGES = ("en", "zh", "en/research-engineering", "zh/research-engineering")
source = (ROOT / "index.html").read_text()
translations = (ROOT / "i18n.js").read_text().split("const chineseCopy = ", 1)[1].split("\n};", 1)[0]
chinese = json.loads(translations + "\n}")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
MARKERS = {"data-i18n": None, "data-i18n-aria": "aria-label", "data-i18n-content": "content"}
BRAND = {"brand-name": "name", "brand-role": "role", "brand-note": "note"}


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=False)
        self.offsets = [0]
        for line in text.splitlines(keepends=True):
            self.offsets.append(self.offsets[-1] + len(line))
        self.records, self.stack = [], []
        self.feed(text)
        assert not self.stack, "Unclosed HTML elements"

    def position(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column

    def handle_starttag(self, tag, attrs):
        raw = self.get_starttag_text()
        record = {"tag": tag, "attrs": dict(attrs), "raw": raw, "start": self.position(), "inner": self.position() + len(raw)}
        self.records.append(record)
        if tag not in VOID:
            self.stack.append(record)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.stack.pop()["end"] = self.position() + len(self.get_starttag_text())

    def handle_endtag(self, tag):
        record = self.stack.pop()
        assert record["tag"] == tag, f"Mismatched HTML: {record['tag']} / {tag}"
        record["end"] = self.position()


def attribute(raw, name, value):
    pattern = rf'(\s{re.escape(name)}=")[^"]*"'
    result, count = re.subn(pattern, lambda match: match[1] + html.escape(value, quote=True) + '"', raw)
    assert count == 1, f"Missing or duplicate {name}: {raw}"
    return result


page = Page(source)
english = {}
for record in page.records:
    for marker, attr in MARKERS.items():
        key = record["attrs"].get(marker)
        if key:
            assert isinstance(chinese.get(key), str), f"Missing Chinese translation: {key}"
            english[f"{marker}:{key}"] = record["attrs"][attr] if attr else source[record["inner"]:record["end"]]
schema_record = next(record for record in page.records if record["attrs"].get("id") == "profile-schema")
schema = json.loads(source[schema_record["inner"]:schema_record["end"]])


def render(language):
    url = f"{BASE}/{language}/"
    changes = []
    for record in page.records:
        attrs, raw = record["attrs"], record["raw"]
        for marker, attr in MARKERS.items():
            key = attrs.get(marker)
            if key and language == "zh":
                if attr:
                    raw = attribute(raw, attr, chinese[key])
                else:
                    changes.append((record["inner"], record["end"], chinese[key]))
        if attrs.get("id") in BRAND and language == "zh":
            changes.append((record["inner"], record["end"], html.escape(chinese[f"brand.makebook.{BRAND[attrs['id']]}"])))
        if record["tag"] == "html":
            raw = attribute(raw, "lang", "zh-Hans" if language == "zh" else "en")
        if attrs.get("rel") == "canonical":
            raw = attribute(raw, "href", url)
        if attrs.get("property") == "og:url":
            raw = attribute(raw, "content", url)
        if attrs.get("property") in ("og:locale", "og:locale:alternate"):
            selected = language if attrs["property"] == "og:locale" else ("en" if language == "zh" else "zh")
            raw = attribute(raw, "content", "zh_CN" if selected == "zh" else "en_US")
        if "data-language" in attrs:
            raw = attribute(raw, "aria-current", "page" if attrs["data-language"] == language else "false")
        if raw != record["raw"]:
            changes.append((record["start"], record["inner"], raw))
    profile = copy.deepcopy(schema)
    profile.update({"@id": url + "#profile", "url": url, "inLanguage": "zh-Hans" if language == "zh" else "en"})
    for field, key in (("name", "page.title"), ("description", "page.description")):
        profile[field] = chinese[key] if language == "zh" else html.unescape(english[f"data-i18n{'-content' if field == 'description' else ''}:{key}"])
    profile["mainEntity"]["description"] = chinese["page.social"] if language == "zh" else english["data-i18n-content:page.social"]
    changes.append((schema_record["inner"], schema_record["end"], "\n" + json.dumps(profile, ensure_ascii=False, indent=2).replace("<", "\\u003c") + "\n  "))
    end = 0
    for start, stop, value in sorted(changes):
        assert end <= start <= stop, "Overlapping HTML replacements"
        end = stop
    result = source
    for start, stop, value in sorted(changes, reverse=True):
        result = result[:start] + value + result[stop:]
    if language == "zh":
        payload = json.dumps(english, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
        result = result.replace("</head>", f'<script type="application/json" id="english-copy">{payload}</script>\n</head>')
    return result


def render_case_studies():
    template = (ROOT / "case-study-template.html").read_text()
    studies = json.loads((ROOT / "case-studies.json").read_text())
    generated = []
    for study in studies.values():
        for language in ("en", "zh"):
            copy = study[language]
            path = f"{language}/work/{study['slug']}"
            canonical = f"{BASE}/{path}/"
            other = "zh" if language == "en" else "en"
            other_path = f"{other}/work/{study['slug']}"
            links = "".join(
                f'<a class="text-link" href="{html.escape(link["href"], quote=True)}">{html.escape(link["label"])} ↗</a>'
                for link in copy["links"]
            )
            stack = "".join(f'<span class="skill-tag">{html.escape(item)}</span>' for item in copy["stack"])
            metrics = "".join(
                f'<div><strong>{html.escape(item["value"])}</strong><span>{html.escape(item["label"])}</span></div>'
                for item in copy["metrics"]
            )
            sections = "".join(
                '<section class="case-section">'
                f'<h2>{html.escape(section["title"])}</h2>'
                + "".join(f'<p>{html.escape(paragraph)}</p>' for paragraph in section["paragraphs"])
                + '</section>'
                for section in copy["sections"]
            )
            entity = {
                "@type": "SoftwareSourceCode",
                "name": copy["title"].split("—")[0].strip(),
                "description": copy["description"],
                "url": canonical,
                "codeRepository": study["repository"],
                "author": {"@id": f"{BASE}/#person"},
            }
            schema = {
                "@context": "https://schema.org",
                "@type": "WebPage",
                "url": canonical,
                "name": copy["title"],
                "description": copy["description"],
                "inLanguage": "zh-Hans" if language == "zh" else "en",
                "breadcrumb": {
                    "@type": "BreadcrumbList",
                    "itemListElement": [
                        {"@type": "ListItem", "position": 1, "name": "Jiachen Xie", "item": f"{BASE}/{language}/"},
                        {"@type": "ListItem", "position": 2, "name": "Work" if language == "en" else "作品", "item": f"{BASE}/{language}/#work"},
                        {"@type": "ListItem", "position": 3, "name": entity["name"], "item": canonical},
                    ],
                },
                "mainEntity": entity,
            }
            tokens = {
                "lang": "zh-Hans" if language == "zh" else "en",
                "title": copy["title"], "description": copy["description"],
                "canonical": canonical,
                "englishUrl": f"{BASE}/en/work/{study['slug']}/",
                "chineseUrl": f"{BASE}/zh/work/{study['slug']}/",
                "socialImage": f"{BASE}/assets/social-card.png",
                "jsonLd": json.dumps(schema, ensure_ascii=False).replace("<", "\\u003c"),
                "backHref": f"/{language}/research-engineering/",
                "backLabel": "← Research engineering" if language == "en" else "← 研究工程作品",
                "languageHref": f"/{other_path}/",
                "languageLang": "zh-Hans" if language == "en" else "en",
                "languageLabel": "简体中文" if language == "en" else "English",
                "kicker": copy["kicker"], "headline": copy["headline"], "summary": copy["summary"],
                "links": links,
                "image": study["image"], "imageAlt": copy["imageAlt"],
                "roleLabel": "ROLE" if language == "en" else "职责", "role": copy["role"],
                "stackLabel": "TECHNOLOGIES" if language == "en" else "技术", "stack": stack,
                "metricsLabel": "Key results" if language == "en" else "关键结果", "metrics": metrics,
                "sections": sections, "methodTitle": copy["methodTitle"], "method": copy["method"],
            }
            output = template
            for key, value in tokens.items():
                replacement = value if key in {"links", "stack", "metrics", "sections", "jsonLd"} else html.escape(str(value), quote=True)
                output = output.replace("{{" + key + "}}", replacement)
            assert "{{" not in output, f"Unresolved case template token: {path}"
            directory = ROOT / path
            directory.mkdir(parents=True, exist_ok=True)
            (directory / "index.html").write_text(output)
            generated.append(path)
    return generated


POSTS = json.loads((ROOT / "blog-posts.json").read_text())


def post_paragraphs(section):
    """Link cited phrases once, without allowing raw HTML in the article."""
    paragraphs = [html.escape(text) for text in section["paragraphs"]]
    for phrase, url in section.get("references", []):
        assert urlsplit(url).scheme == "https" and urlsplit(url).netloc, url
        label = html.escape(phrase)
        index = next(i for i, text in enumerate(paragraphs) if label in text)
        link = f'<a href="{html.escape(url, quote=True)}">{label}</a>'
        paragraphs[index] = paragraphs[index].replace(label, link, 1)
    return [f"<p>{text}</p>" for text in paragraphs]


def render_posts():
    organization = schema["mainEntity"]["worksFor"]
    template = (ROOT / "post-template.html").read_text()
    generated = []
    for post in POSTS:
        slug = post["slug"]
        published = datetime.fromisoformat(post["date"]).replace(tzinfo=timezone(timedelta(hours=8)))
        for code in ("en", "zh"):
            cn = code == "zh"
            data = post[code]
            path = f"{code}/blog/{slug}"
            url = f"{BASE}/{path}/"
            image = f"{BASE}/assets/{slug}-{code}.png?v=2"
            lang = "zh-Hans" if cn else "en"
            post_schema = {
                "@context": "https://schema.org", "@type": "BlogPosting",
                "@id": url + "#article", "url": url, "mainEntityOfPage": url,
                "inLanguage": lang, "headline": data["title"], "description": data["description"],
                "datePublished": published.isoformat(), "image": image,
                "author": {"@type": "Person", "@id": BASE + "/#person", "name": data["author"],
                           "url": f"{BASE}/{code}/", "jobTitle": "CTO", "worksFor": organization},
                "about": organization,
                "citation": [url for part in data["sections"] for _, url in part.get("references", [])],
            }
            toc, sections = [], []
            for section in data["sections"]:
                sid = html.escape(section["id"])
                toc.append(f'<a href="#{sid}">{html.escape(section["nav"])}</a>')
                parts = [f'<section id="{sid}"><h2>{html.escape(section["title"])}</h2>']
                parts.extend(post_paragraphs(section))
                if section.get("quote"):
                    parts.append(f'<blockquote>{html.escape(section["quote"])}</blockquote>')
                sections.append("\n            ".join(parts) + "\n          </section>")
            markup = {
                "toc": "\n          ".join(toc), "sections": "\n          ".join(sections),
                "links": "\n            ".join(
                    f'<a href="{html.escape(href)}">{html.escape(label)} ↗</a>' for label, href in data["links"]),
                "schema": json.dumps(post_schema, ensure_ascii=False).replace("<", "\\u003c"),
            }
            labels = {
                "lang": lang, "code": code, "slug": slug, "url": url, "image": image,
                "date": published.isoformat(), "displayDate": published.strftime("%Y.%m.%d"),
                "english": f"{BASE}/en/blog/{slug}/", "chinese": f"{BASE}/zh/blog/{slug}/",
                "locale": "zh_CN" if cn else "en_US", "other": "en" if cn else "zh",
                "switch": "English" if cn else "简体中文", "otherLang": "en" if cn else "zh-Hans",
                "home": "谢佳辰的个人主页" if cn else "Jiachen Xie’s homepage",
                "all": "全部文章" if cn else "All writing", "contents": "本文目录" if cn else "In this essay",
                "funding": "天使轮融资" if cn else "Angel round", "projects": "返回项目介绍" if cn else "Back to the project",
                "back": "回到顶部" if cn else "Back to top",
            }
            labels.update({k: v for k, v in data.items() if isinstance(v, str)})
            tokens = {k: html.escape(v) for k, v in labels.items()}
            tokens["headline"] = tokens["title"]
            tokens.update(markup)
            output = re.sub(r'\{\{(\w+)\}\}', lambda match: tokens[match[1]], template)
            assert "{{" not in output, path
            target = ROOT / path
            target.mkdir(parents=True, exist_ok=True)
            (target / "index.html").write_text(output)
            generated.append(path)
    return generated


def render_feed():
    """Use the same source links, dates and Chinese copy as the article archive."""
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = "谢佳辰 Caesar · 文章与随笔"
    ET.SubElement(channel, "link").text = BASE + "/zh/#writing"
    ET.SubElement(channel, "description").text = "谢佳辰的创业笔记、工程实践与模型评测"
    ET.SubElement(channel, "language").text = "zh-CN"
    stories = [(post["date"], post["zh"]["title"], post["zh"]["description"],
                f'{BASE}/zh/blog/{post["slug"]}/') for post in POSTS]
    for article in page.records:
        if article["attrs"].get("class") != "writing-copy":
            continue
        content = Page(source[article["inner"]:article["end"]])
        fields = [record["attrs"] for record in content.records]
        link = next(a["href"] for a in fields if "href" in a)
        date = next(a["datetime"] for a in fields if "datetime" in a)
        keys = [a["data-i18n"] for a in fields if "data-i18n" in a]
        assert link.startswith("https://"), link
        title, summary = (chinese[next(key for key in keys if key.endswith(suffix))]
                          for suffix in (".title", ".description"))
        stories.append((date, title, summary, link))
    for date, title, summary, link in sorted(stories, reverse=True):
        item = ET.SubElement(channel, "item")
        ET.SubElement(item, "title").text = title
        ET.SubElement(item, "description").text = summary
        ET.SubElement(item, "link").text = link
        ET.SubElement(item, "guid").text = link
        published = datetime.fromisoformat(date).replace(tzinfo=timezone(timedelta(hours=8)))
        ET.SubElement(item, "pubDate").text = format_datetime(published)
    ET.indent(rss)
    ET.ElementTree(rss).write(ROOT / "writing.xml", encoding="utf-8", xml_declaration=True)


render_feed()
PUBLIC_PAGES += tuple(render_case_studies()) + tuple(render_posts())

for language in ("en", "zh"):
    directory = ROOT / language
    directory.mkdir(exist_ok=True)
    (directory / "index.html").write_text(render(language))

(ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n")
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{BASE}/{path}/</loc></url>\n" for path in PUBLIC_PAGES) + "</urlset>\n")

for path in PUBLIC_PAGES:
    output = Page((ROOT / path / "index.html").read_text())
    for record in output.records:
        for attr in ("href", "src"):
            value = record["attrs"].get(attr, "")
            target = urlsplit(value)
            if value and not target.scheme and target.path:
                assert target.path.startswith("/"), f"Relative asset would break language pages: {value}"
                assert (ROOT / target.path.lstrip("/")).exists(), f"Missing local target: {value}"
print("Generated bilingual blog, /en/, /zh/, writing.xml, robots.txt and sitemap.xml; translations, HTML and local links checked.")
