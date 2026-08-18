/* ==========================================================================
   Renderer. Reads content.json and builds the page.

   You should not need to edit this file to change the site — text, links,
   images, colours, ventures, papers and languages all live in content.json.

   Everything from the JSON is inserted with textContent, never innerHTML, so
   an ampersand or a stray angle bracket in the copy can never break the page
   or inject markup.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- utils */

  /**
   * el('a.venture', { href: '#x' }, 'label')
   * Tag may carry dot-classes. Children may be nodes, strings, or nullish
   * (skipped) so optional content collapses without branching at call sites.
   */
  function el(tag, attrs, children) {
    var parts = tag.split('.');
    var node = document.createElement(parts[0]);
    if (parts.length > 1) node.className = parts.slice(1).join(' ');

    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'text') node.textContent = v;
        else if (k === 'class') node.className = node.className ? node.className + ' ' + v : v;
        else if (k === 'style') node.setAttribute('style', v);
        else node.setAttribute(k, v === true ? '' : v);
      });
    }

    append(node, children);
    return node;
  }

  function append(node, children) {
    if (children === null || children === undefined || children === false) return;
    if (Array.isArray(children)) {
      children.forEach(function (c) { append(node, c); });
      return;
    }
    node.appendChild(children.nodeType ? children : document.createTextNode(String(children)));
  }

  /** External links get the full rel; in-page hashes and local files don't. */
  function link(href, attrs, children) {
    var a = el('a', attrs || {}, children);
    a.setAttribute('href', href);
    if (/^https?:\/\//i.test(href)) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
    return a;
  }

  function section(cls, attrs, children) {
    return el('section' + (cls ? '.' + cls : ''), attrs, children);
  }

  /* ---------------------------------------------------------------- theme */

  var TOKENS = {
    bg: '--color-bg',
    surface: '--color-surface',
    text: '--color-text',
    accent: '--color-accent',
    accent2: '--color-accent-2',
    heroBg: '--color-hero-bg',
    fontHeading: '--font-heading',
    fontBody: '--font-body',
    maxWidth: '--max-width',
    gutter: '--gutter',
    rule: '--rule'
  };

  function applyTheme(theme) {
    if (!theme) return;
    var root = document.documentElement;

    Object.keys(TOKENS).forEach(function (key) {
      if (theme[key]) root.style.setProperty(TOKENS[key], theme[key]);
    });

    if (theme.accentRamp) {
      Object.keys(theme.accentRamp).forEach(function (step) {
        root.style.setProperty('--color-accent-' + step, theme.accentRamp[step]);
      });
    }
    if (theme.radius) {
      ['sm', 'md', 'lg'].forEach(function (s) {
        root.style.setProperty('--radius-' + s, theme.radius);
      });
    }
  }

  function applyMeta(site) {
    if (!site) return;
    if (site.title) document.title = site.title;
    if (site.lang) document.documentElement.setAttribute('lang', site.lang);
    if (site.description) {
      var m = document.querySelector('meta[name="description"]');
      if (m) m.setAttribute('content', site.description);
    }
  }

  /* ------------------------------------------------------------ fragments */

  /** The solid accent button used in the hero, page heads and contact panel. */
  function ctaLink(cta, cls) {
    if (!cta || !cta.href) return null;
    return link(cta.href, {
      class: 'cta ' + cls,
      download: cta.download || null,
      text: cta.label
    });
  }

  function sectionLabel(index, title) {
    return el('div.section-label', null, [
      index ? el('span.section-label__index', { text: index }) : null,
      el('h2', { text: title })
    ]);
  }

  function framedImage(image, frameClass) {
    if (!image || !image.src) return null;
    return el('div.frame' + (frameClass ? '.' + frameClass : ''), null,
      el('img', {
        src: image.src,
        alt: image.alt || '',
        loading: 'lazy',
        decoding: 'async',
        style: image.position ? 'object-position: ' + image.position + ';' : null
      }));
  }

  /* ------------------------------------------------------------- ventures */

  function ventureCard(v, i, variant) {
    var n = String(i + 1).padStart(2, '0');
    var live = v.url && v.status !== 'in-development';

    var kicker = variant === 'lg' ? n : n + ' / ' + (v.category || '');
    var ctaText = live
      ? (variant === 'lg' ? 'Visit ' + v.name + ' →' : 'Open platform →')
      : (v.statusLabel || 'In development');

    var body = [
      el('p.venture__kicker', { text: kicker }),
      el(variant === 'lg' ? 'h2.venture__title' : 'h3.venture__title', { text: v.name }),
      el('p.venture__body', { text: v.description }),
      el('span', { class: 'venture__cta' + (live ? '' : ' venture__cta--muted'), text: ctaText })
    ];

    var cls = 'venture' + (variant === 'lg' ? ' venture--lg' : '');

    // No URL means there is nothing to click — render a plain article so the
    // card is not announced as a dead link.
    return live
      ? link(v.url, { class: cls + ' lift' }, body)
      : el('article', { class: cls }, body);
  }

  function ventureGrid(ventures, variant) {
    return el('div.card-grid', null, ventures.map(function (v, i) {
      return ventureCard(v, i, variant);
    }));
  }

  /* ---------------------------------------------------------------- pages */

  function pageHead(head, id) {
    if (!head) return null;
    var hasCta = !!(head.cta && head.cta.href);
    return section('page-head', { class: 'page-head--' + id + (hasCta ? ' page-head--has-cta' : '') },
      el('div.page-head__inner', null, [
        head.eyebrow ? el('p.page-head__eyebrow', { text: head.eyebrow }) : null,
        el('h1.page-head__title', { text: head.title }),
        head.body ? el('p.page-head__body', { text: head.body }) : null,
        ctaLink(head.cta, 'page-head__cta')
      ]));
  }

  function renderHome(page, data) {
    var hero = page.hero || {};
    var intro = page.intro || {};

    // Spaces are folded into the adjacent phrase rather than emitted as their
    // own text nodes: Chrome shapes each text node independently, and the extra
    // node boundaries shift the separator by a fraction of a pixel.
    var items = hero.tagline || [];
    var tagline = [];
    items.forEach(function (t, i) {
      tagline.push((i ? ' ' : '') + t + (i < items.length - 1 ? ' ' : ''));
      if (i < items.length - 1) tagline.push(el('span.sep', { text: '•' }));
    });

    return [
      section('hero', null, [
        hero.image ? el('img.hero__img', {
          src: hero.image.src,
          alt: hero.image.alt || '',
          fetchpriority: 'high',
          decoding: 'async',
          style: hero.image.position ? 'object-position: ' + hero.image.position + ';' : null
        }) : null,
        el('div.hero__scrim'),
        el('div.hero__rule'),
        el('div.hero__inner', null,
          el('div.hero__copy', null, [
            el('h1.hero__title.hin', { text: hero.title }),
            tagline.length ? el('p.hero__tagline.hin2', null, tagline) : null,
            el('div.hero__bar.hin2'),
            hero.body ? el('p.hero__body.hin3', { text: hero.body }) : null,
            hero.cta ? el('div.hin3', null, ctaLink(hero.cta, 'hero__cta')) : null
          ]))
      ]),

      section('home-intro', null, [
        intro.eyebrow ? el('p.eyebrow', { text: intro.eyebrow }) : null,
        intro.body ? el('p.home-intro__body', { text: intro.body }) : null,
        ventureGrid(data.ventures || [], 'sm')
      ])
    ];
  }

  function renderResearch(page) {
    var pubs = page.publications;
    var talk = page.speaking;

    var pubSection = pubs && (pubs.items || []).length
      ? section('publications', null, [
          sectionLabel(pubs.section, pubs.title),
          pubs.body ? el('p.section-intro', { text: pubs.body }) : null,
          pubs.items.map(function (p, i) {
            return el('article.publication', null, [
              el('span.publication__index', { text: String(i + 1).padStart(2, '0') }),
              el('div', null, [
                el('h3.publication__title', { text: p.title }),
                p.body ? el('p.publication__body', { text: p.body }) : null,
                p.value ? el('p.publication__value', null, [
                  el('strong', { text: p.valueLabel || 'Strategic value —' }),
                  ' ' + p.value
                ]) : null,
                (p.pdf || p.pdfNote) ? el('div.publication__actions', null, [
                  p.pdf ? link(p.pdf.href, {
                    class: 'cta publication__pdf', target: '_blank', rel: 'noopener', text: p.pdf.label
                  }) : null,
                  p.pdfNote ? el('span.publication__note', { text: p.pdfNote }) : null
                ]) : null,
                (p.tags || []).length ? el('div.publication__tags', null,
                  p.tags.map(function (t) {
                    return el('span', { class: 'tag tag-' + (t.style || 'outline'), text: t.label });
                  })) : null
              ])
            ]);
          })
        ])
      : null;

    var talkSection = talk
      ? section('speaking', null, el('div.speaking__inner', null, [
          sectionLabel(talk.section, talk.title),
          talk.body ? el('p.section-intro', { text: talk.body }) : null,
          talk.feature ? el('div.speaking__feature', null, [
            el('div', null, [
              talk.feature.eyebrow ? el('p.speaking__eyebrow', { text: talk.feature.eyebrow }) : null,
              el('h3.speaking__title', { text: talk.feature.title }),
              talk.feature.location ? el('p.speaking__location', { text: talk.feature.location }) : null,
              (talk.feature.body || []).map(function (t) {
                return el('p.speaking__body', { text: t });
              })
            ]),
            framedImage(talk.feature.image)
          ]) : null,
          (talk.gallery || []).length ? el('div.gallery', null,
            talk.gallery.map(function (g) {
              return el('figure', null, [
                framedImage(g),
                el('figcaption', null, [
                  g.captionLead ? el('strong', { text: g.captionLead }) : null,
                  g.caption ? ' ' + g.caption : null
                ])
              ]);
            })) : null
        ]))
      : null;

    return [pubSection, talkSection];
  }

  function renderVentures(page, data) {
    return [
      section('ventures-list', null, [
        page.eyebrow ? el('p.eyebrow', { text: page.eyebrow }) : null,
        ventureGrid(data.ventures || [], 'lg')
      ])
    ];
  }

  function renderContact(page, data) {
    var langs = page.languages;
    var touch = page.getInTouch;
    var doss = page.dossier;

    var langSection = langs && (langs.items || []).length
      ? section('languages', null, [
          el('h2.languages__title', { text: langs.title }),
          langs.body ? el('p.languages__body', { text: langs.body }) : null,
          el('div.languages__list', null, langs.items.map(function (l) {
            return el('div', null, [
              el('div.lang__head', null, [
                el('span.lang__name', { text: l.name }),
                el('span.lang__level', { text: l.level })
              ]),
              el('div.lang__track', {
                role: 'img',
                'aria-label': l.name + ': ' + l.level
              }, el('div.lang__fill', { style: 'width: ' + l.value + '%;' }))
            ]);
          }))
        ])
      : null;

    var panel = (touch || doss)
      ? section('contact-panel', null, [
          touch ? el('div.contact-panel__main', null, [
            el('h2.panel-title', { text: touch.title }),
            el('p.contact__headline', { text: touch.headline }),
            touch.body ? el('p.contact__body', { text: touch.body }) : null,
            (touch.buttons || []).length ? el('div.contact__buttons', null,
              touch.buttons.map(function (b) {
                return link(b.href, {
                  class: b.style === 'outline' ? 'cta-outline' : 'cta',
                  text: b.label
                });
              })) : null,
            el('div.contact__address', null, [
              el('p.contact__address-label', { text: touch.addressLabel }),
              el('p.contact__address-value', null,
                link('mailto:' + data.site.email, { text: data.site.email }))
            ])
          ]) : null,

          doss ? el('aside.contact-panel__aside', null, [
            el('h2.panel-title', { text: doss.title }),
            doss.body ? el('p.dossier__body', { text: doss.body }) : null,
            doss.download ? link(doss.download.href, {
              class: 'btn btn-primary btn-block dossier__download',
              download: doss.download.download || null,
              text: doss.download.label
            }) : null,
            doss.viewLink ? link(doss.viewLink.href, {
              class: 'dossier__view', target: '_blank', rel: 'noopener', text: doss.viewLink.label
            }) : null,
            (doss.links || []).length ? [
              el('h2', { class: 'panel-title dossier__links-title', text: doss.linksTitle }),
              doss.links.map(function (l) {
                return link(l.href, { class: 'dossier__link lift' }, [
                  el('span', { text: l.label }),
                  el('span.dossier__link-action', { text: l.action })
                ]);
              })
            ] : null
          ]) : null
        ])
      : null;

    return [langSection, panel];
  }

  var RENDERERS = {
    home: renderHome,
    research: renderResearch,
    ventures: renderVentures,
    contact: renderContact
  };

  /* --------------------------------------------------------- chrome + app */

  function renderHeader(data, onNav) {
    var brand = link('#home', { class: 'brand' }, el('span', { text: data.site.brand }));
    brand.addEventListener('click', onNav('home'));

    var nav = el('nav.site-nav', { 'aria-label': 'Primary' }, (data.nav || []).map(function (item) {
      var a = link('#' + item.id, { class: 'navlink', 'data-page': item.id, text: item.label });
      a.addEventListener('click', onNav(item.id));
      return a;
    }));

    return el('header.site-header', null, el('div.navwrap', null, [brand, nav]));
  }

  function renderFooter(data, onNav) {
    var cols = (data.footer && data.footer.columns) || [];

    var columns = cols.map(function (col) {
      var links = [];

      if (col.type === 'nav') {
        (data.nav || []).forEach(function (item) {
          var a = link('#' + item.id, { text: item.label });
          a.addEventListener('click', onNav(item.id));
          links.push(a);
        });
      }
      (col.links || []).concat(col.extra || []).forEach(function (l) {
        links.push(link(l.href, {
          class: l.accent ? 'is-accent' : null,
          download: l.download || null,
          text: l.label
        }));
      });

      return el('div', null, [
        el('p.site-footer__col-title', { text: col.title }),
        el('div.site-footer__links', null, links)
      ]);
    });

    return el('footer.site-footer', null, [
      el('div.site-footer__cols', null, [
        el('div', null, [
          el('p.site-footer__brand', { text: data.site.brand }),
          el('div.site-footer__brand-links', null,
            link('mailto:' + data.site.email, { class: 'is-accent', text: data.site.email }))
        ])
      ].concat(columns)),
      el('div.site-footer__bar', null,
        el('div.site-footer__bar-inner', null,
          el('span', { text: data.site.copyright })))
    ]);
  }

  function start(data) {
    applyTheme(data.theme);
    applyMeta(data.site);

    var ids = (data.nav || []).map(function (n) { return n.id; });
    var home = ids[0] || 'home';

    var app = document.getElementById('app');
    app.textContent = '';

    var main = el('main.pg', { id: 'main' });
    var header = renderHeader(data, navHandler);
    app.appendChild(header);
    app.appendChild(main);
    app.appendChild(renderFooter(data, navHandler));

    function current() {
      var h = (location.hash || '').replace('#', '');
      return ids.indexOf(h) >= 0 ? h : home;
    }

    function draw() {
      var id = current();
      var page = (data.pages && data.pages[id]) || {};
      var render = RENDERERS[id];

      // Replacing the node (rather than emptying it) restarts the .pg
      // entry animation on every navigation, as the original did.
      var next = el('main.pg', { id: 'main' });
      append(next, pageHead(page.head, id));
      if (render) append(next, render(page, data));
      main.replaceWith(next);
      main = next;

      header.querySelectorAll('.navlink').forEach(function (a) {
        if (a.getAttribute('data-page') === id) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    }

    function navHandler(id) {
      return function (e) {
        if (e) e.preventDefault();
        history.replaceState(null, '', '#' + id);
        draw();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    }

    window.addEventListener('hashchange', draw);
    draw();
  }

  function fail(message, detail) {
    var app = document.getElementById('app');
    app.textContent = '';
    app.appendChild(el('div', {
      style: 'max-width:44em;margin:12vh auto;padding:0 24px;font:16px/1.6 system-ui,sans-serif;'
    }, [
      el('h1', { style: 'font-size:24px;margin:0 0 12px;', text: 'Could not load content.json' }),
      el('p', { text: message }),
      detail ? el('pre', {
        style: 'white-space:pre-wrap;background:#eae9e9;padding:12px;font-size:13px;',
        text: String(detail)
      }) : null
    ]));
  }

  fetch('content.json', { cache: 'no-cache' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + r.statusText);
      return r.json();
    })
    .then(start)
    .catch(function (err) {
      // The overwhelmingly common cause is opening index.html straight off
      // disk, where fetch() is blocked by the file:// origin policy.
      fail(location.protocol === 'file:'
        ? 'Opening the file directly does not work — the browser blocks reading content.json from file://. Serve the folder instead: run "python3 -m http.server 8000" in this directory and open http://localhost:8000'
        : 'The file is missing or contains invalid JSON. Check it with: python3 -m json.tool content.json',
        err && err.message);
      console.error(err);
    });
})();
