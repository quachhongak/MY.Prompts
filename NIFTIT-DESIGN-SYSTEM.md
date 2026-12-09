# NIFTIT Design System — Reference

Portable design reference for building apps, webpages, or documents on brand for NIFTIT LLC (Microsoft 365 consultancy, NYC). Built from the public site source (github.com/niftit/NIFTIT.Nuxt.website.2023). Feed this whole file to an agent/app as system context.

## Brand

NIFTIT is a Microsoft 365 consultancy: consulting, customization/development, migration, security and compliance, on SharePoint, Teams, Azure, Power Platform and Dynamics 365. Voice is "we" to "you", plural, matter-of-fact, slightly formal, full sentences that often run long. No emoji anywhere.

- Title case for headings/buttons, sentence case for body. Buttons: "Download Brochure", "Contact Us", "Get in touch", "Learn more".
- Product names spelled in full and capitalized exactly: Microsoft 365, SharePoint, Power Automate, Power BI, Dynamics 365, SPFX.
- Bold carries the claim mid-sentence, not pull-quotes: "we harness the stack and technologies offered by **Microsoft 365 to build solutions ranging from simple to highly complex**".
- Numbers are loose approximations with a label under them: "100+", "Over 50", "30+" — never precise stats or percentages.
- Section labels: one-word eyebrow + "What we…" headline (Services / *What we do*, Projects / *What we have built*).
- The only informal word is "nifty". Exclamation marks: roughly once a page, max.

## Color

One red does nearly all the work. No blue, no amber, no gradients except two black scrims.

```css
--color-1:#E41513;  /* NIFTIT red — titles, links, primary buttons, active states */
--color-9:#D21610;  /* image overlays, flip-card fronts */
--color-10:#AE170A; /* deep red — contact CTA, trapezoid ticks */
--red-video-overlay:#B01917; /* homepage video wash */
--color-2:#161616;  /* body text (ink) */
--color-3:#525252;  /* secondary text */
--color-7:#6F6F6F;  /* secondary text, pagination */
--color-5:#8D8D8D;  /* borders */
--color-4:#FAFAFA;  /* flat ground, light */
--color-6:#F4F4F4;  /* card ground */
--dark:#212529;     /* footer / .bg-dark */
--color-8:#399933;  /* green, rare */
--color-11:#198038; /* green check */
--overlay-red:rgba(210,22,16,.8);
--overlay-dark:rgba(0,0,0,.5);
```

Never introduce a second accent hue.

## Type

Graphik in three separately-declared families — no italics, no second typeface, no serif/mono.

```css
--font-regular:"Graphik Regular",system-ui,sans-serif; /* prose, captions */
--font-medium:"Graphik Medium",system-ui,sans-serif;   /* body default, UI */
--font-semibold:"Graphik semibold",system-ui,sans-serif; /* headings */
```

Sizes: 60px hero (32px mobile) · 42px section headline (red, 28px mobile) · 40/32/28/24/20px headings · 16px body · 13px tags/breadcrumbs/bylines · 12px copyright.

## Spacing & layout

- Full-bleed bands, 48px page gutter (`--space-5: 3rem`), 24px grid gap (48px for tech-logo grids).
- Inside each band: 4/8 split — heading/copy/CTA in the left third, cards/content in the right two-thirds.
- Fixed header docks to a white bar after 40px scroll; a "Contact Us" tab pins bottom-right always.
- Interior pages start 107px down to clear the header.

## Shape, shadow, motion

- **Square corners everywhere** (`rounded-0` on every button, card, input, modal). Exceptions: 6px radius on blog thumbnails, pill-shaped filter chips.
- Cards: flat gray blocks, **no shadow, no border, no radius**.
- Signature button shadow — soft drop + inset bottom lip, reads as physically pressed:
  `0px 2px 2px rgba(0,0,0,.25),0px 1px 3px rgba(0,0,0,.1),0px 1px 2px rgba(0,0,0,.06),inset 0px -3px 0px rgba(0,0,0,.25)`
- The wedge motif: bands are `clip-path`-sheared 5–10% so sections meet on a diagonal, alternating direction down the page. Hexagon shape reused for carousel indicators (red outline, filled when active — never round dots).
- Motion is slow and linear: `ease`/`ease-in-out` only, never spring/bounce. 0.15s opacity, 0.2s image scale, 0.3s color, 0.6s flips/header dock, 1s AnimatedButton stroke travel.
- Hover = color swap, not lift: red buttons → black, dark buttons → red, white buttons → red w/ white text, thumbnails scale to 0.95 (only transform-on-hover use). No defined `:active`/press state beyond the button's baked-in inset lip.
- No blur/frosted-glass anywhere. Transparency only: 80% red/dark wash on hero media, 50% black behind mega menu, 75% opacity secondary copy on dark grounds.

## Iconography

Two CDN icon fonts, no custom SVG icon set:

```html
<link rel="stylesheet" href="https://use.fontawesome.com/releases/v6.3.0/css/all.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.3/font/bootstrap-icons.css">
```

Bootstrap Icons for UI/buttons (`bi-download`, `bi-arrow-right-short`, `bi-search`, `bi-check2` in green). Font Awesome for chevrons, hamburger, social (`fas fa-angle-right`, `fa-brands fa-linkedin`). Icons inherit `currentColor`, decorative only — never the sole label. No emoji; only `&bull;` and `&times;` as unicode "icons".

## Components available

`components/` in the NIFTIT Design System project — 27 components, each shipping `.jsx` + `.d.ts` (props) + `.prompt.md` (usage):

- **core** — Button, AnimatedButton, SectionHeading, Wedge, TagList, FilterChip
- **cards** — ServiceCard, MainProjectCard, SmallProjectCard, ProjectCard, BlogPostCard, ProfileCard, NextProject
- **navigation** — SiteHeader, MegaMenu, SiteFooter, BreadCrumbs, AsideNavigation, Pagination
- **forms** — Checkbox, TextField, Accordion, ProjectFilter
- **feedback** — Testimonial, HexIndicators, SubscribePopup, StatBlock

A clickable 4-screen UI kit recreation of niftit.com (home, projects, team, contact) lives in `ui_kits/website/`.

## Fonts

Three Graphik OTFs (Regular/Medium/Semibold only — no italic, no light, no bold; don't synthesize a weight that doesn't exist). Files at `assets/fonts/Graphik{Regular,Medium,Semibold}.otf` in the design-system project.

## Gaps / placeholders

Testimonials, FAQ answers, project excerpts and blog copy come from a CMS not reachable at build time — any such copy in the UI kit is a clearly-marked placeholder in brand voice, not real content. Mobile layouts are not recreated (desktop-only). Replace placeholders with real copy before shipping.

## Full source

Full components, specimen cards, tokens CSS, assets, and the UI kit live in the "NIFTIT Design System" project. Repo source: https://github.com/niftit/NIFTIT.Nuxt.website.2023 (branch `master`). Live site: https://www.niftit.com
