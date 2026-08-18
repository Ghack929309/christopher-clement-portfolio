# Christopher Clement — Portfolio

A static site. No build step, no dependencies, no framework.
**Everything you edit lives in one file: [`content.json`](content.json).**

---

## Live site

**https://jonathancalixte.github.io/christopher-clement-portfolio/**

## Running it locally

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` by double-clicking will **not** work — browsers block reading
`content.json` from a `file://` page. The site tells you this if it happens.

## Deploying to GitHub Pages

First time only — create the repo and push:

```bash
# 1. Create an EMPTY repo named christopher-clement-portfolio at
#    https://github.com/new  (no README, no .gitignore, no licence)

# 2. From this folder:
git remote add origin https://github.com/jonathancalixte/christopher-clement-portfolio.git
git push -u origin main
```

Then turn Pages on: **Settings → Pages → Source: _Deploy from a branch_ →
Branch: `main`, folder: `/ (root)` → Save.** The first build takes a minute or two.

After that, publishing a change is just:

```bash
git add -A && git commit -m "Update content" && git push
```

Pages redeploys automatically on every push to `main`.

### If the site looks unstyled or images 404

Check that `.nojekyll` is still in the repo root. Without it GitHub runs the files
through Jekyll, which can swallow paths it does not expect.

### Custom domain

Settings → Pages → Custom domain. Add a file named `CNAME` in the repo root
containing just the domain, and update the `og:url` / `og:image` tags in
`index.html` to match.

## What lives where

| File | What it is | Edit it? |
|---|---|---|
| `content.json` | All text, links, images, colours | **Yes — this is the one** |
| `index.html` | Empty shell | Rarely |
| `css/style.css` | The design | Only to change layout |
| `css/fonts.css` | Generated `@font-face` rules | No |
| `js/app.js` | Renders `content.json` into the page | No |
| `assets/img/` | Photos | Add files, then reference them from JSON |
| `assets/docs/` | Résumé + research PDF | Replace files, keep the names |

After editing `content.json`, check it parses before you push:

```bash
python3 -m json.tool content.json > /dev/null && echo OK
```

A trailing comma or a missing quote is the only way to break this site.

---

## Cookbook

### Add a venture

Append to the `ventures` array. It appears on **both** the Home page and the
AI Ventures page automatically, with the right heading size and button wording
for each. Numbering (`01`, `02`, …) is automatic.

```json
{
  "id": "newthing",
  "name": "New Thing",
  "category": "AI VENTURE",
  "url": "https://example.com/",
  "status": "live",
  "description": "One or two sentences."
}
```

Not launched yet? Use `"url": null` and `"status": "in-development"` — the card
renders without a link and shows "In development" instead of a button.

The grid is two columns; if you have an odd number, the last card spans the full
width on its own. Nothing to configure.

### Add a publication

Append to `pages.research.publications.items`. Numbering is automatic.

```json
{
  "title": "Paper title",
  "body": "The abstract.",
  "valueLabel": "Strategic value —",
  "value": "Why it transposes elsewhere.",
  "pdf": { "label": "Read full paper (PDF) →", "href": "assets/docs/paper.pdf" },
  "pdfNote": "Opens in a new tab",
  "tags": [{ "label": "Topic", "style": "outline" }]
}
```

Tag styles: `"outline"` (red border) or `"accent"` (filled pink).
Drop the `pdf` and `pdfNote` keys entirely if there is no file yet.

### Add a speaking photo

Put the image in `assets/img/`, then append to
`pages.research.speaking.gallery`:

```json
{
  "src": "assets/img/my-photo.jpg",
  "alt": "Describe the photo for screen readers.",
  "position": "50% 50%",
  "captionLead": "Event name.",
  "caption": "The rest of the caption."
}
```

`position` is the CSS `object-position` — it decides which part of the photo stays
visible inside the fixed 4:5 crop. `50% 50%` is centred; lower the second number
to favour the top of the image (useful when a face is being cut off).

**Resize photos before committing them.** Anything wider than ~1200px is wasted —
it is displayed at about 600px. On macOS:

```bash
sips -Z 1200 -s formatOptions 82 photo.jpg
```

### Change a language bar

`pages.contact.languages.items` — `value` is the bar width as a percentage.

```json
{ "name": "German", "level": "A2 · Basic", "value": 30 }
```

### Change the accent colour

In `theme`. Change `accent` **and** the six `accentRamp` steps together — the ramp
supplies the hover, tint and eyebrow shades, so changing only `accent` leaves red
tints behind. For a navy accent (`#1b3a8f`), for example:

```json
"accent": "#1b3a8f",
"accentRamp": {
  "100": "#eef2fb", "200": "#d7e0f5", "400": "#8fa8e0",
  "600": "#16307a", "700": "#102456", "800": "#0b1938"
}
```

Steps run light (100) to dark (800). The rest of `theme` — `bg`, `surface`, `text`,
`heroBg`, fonts, `maxWidth` — works the same way: change the value, reload.

### Rename or reorder pages

The `nav` array drives the header, the footer links and the URL hashes at once.
Reorder it to reorder the menu; change a `label` to rename a page.

Changing an `id` also changes its URL (`#research` → `#writing`) and must match the
key under `pages`. The first entry is the default page.

### Remove a section

Delete its key from `content.json`. An absent `speaking`, `publications`,
`languages` or `dossier` block is simply skipped — the page still renders.

---

## Notes

- Text is inserted as text, never as HTML, so `&`, `<` and quotes in your copy are
  safe and cannot break the page. Markup inside a JSON string will show up as
  literal characters rather than rendering.
- The site is four pages behind one URL, switched by the `#hash`. Deep links like
  `…/#contact` work and are shareable.
- Fonts (Archivo) are self-hosted in `assets/fonts/` — no Google Fonts request, so
  the site loads the same offline and behind a firewall.
- **One exception to the "everything is in content.json" rule:** the `og:` link-preview
  tags near the top of `index.html`. Social crawlers (LinkedIn, Slack, X) do not run
  JavaScript, so those tags cannot be filled in from the JSON the way `<title>` is. If
  you change the site title, description or URL, update them there too.
- The research PDF is the full ~7 MB proceedings volume, in Russian; the paper begins
  at printed page 278. That is why its link opens in a tab instead of downloading.
