# NIFTIT Design Guidelines for Web Applications

Instructions for building NIFTIT-branded web applications. Follow these rules for every screen, component and style decision in this project. Values are taken from the NIFTIT Design System, which was built from the public website source (github.com/niftit/NIFTIT.Nuxt.website.2023). Where the website has no equivalent for an application pattern (tables, status badges, toasts), this file defines one that stays inside the brand rules.

## Hard rules

1. One accent colour: NIFTIT red `#E41513`. Never introduce a second accent hue (no blue links, no amber warnings, no purple highlights).
2. One typeface: Graphik (Regular, Medium, Semibold). No other font, no italics, no bold/light weights, no monospace except in genuine code blocks.
3. Square corners on everything. `border-radius: 0` is the default for buttons, inputs, cards, modals, menus, badges and tables.
4. No gradients except the two black scrims listed below. No blur, no frosted glass, no backdrop filters.
5. No emoji in UI or copy. Icons come from Bootstrap Icons and Font Awesome only.
6. Hover is a colour swap, never a lift or scale-up. Motion uses `ease` / `ease-in-out` only; no springs or bounce.
7. Cards are flat gray blocks with no shadow, no border and no radius.

## Colour

Define these as CSS custom properties at `:root` and reference them everywhere. Do not hard-code hex values in components.

```css
:root {
  /* Brand reds */
  --red: #E41513;          /* primary action, links, active states, headings */
  --red-dark: #D21610;     /* image overlays, selected-row rail, card top edges */
  --red-deep: #AE170A;     /* error text/borders, destructive confirm, accent ticks */

  /* Neutrals */
  --ink: #161616;          /* body text */
  --gray-700: #525252;     /* secondary text */
  --gray-600: #6F6F6F;     /* tertiary text, placeholders, pagination */
  --gray-500: #8D8D8D;     /* borders, dividers, disabled text (not for body copy) */
  --gray-100: #F4F4F4;     /* card / panel ground, table header, hover row */
  --gray-50:  #FAFAFA;     /* page ground behind panels */
  --white:    #FFFFFF;
  --dark:     #212529;     /* sidebar / footer / dark surfaces */

  /* Status */
  --success: #198038;      /* confirmation tick, success text */

  /* Overlays */
  --overlay-red:  rgba(210, 22, 16, .8);  /* wash over photography */
  --overlay-dark: rgba(0, 0, 0, .5);      /* modal / drawer backdrop */
  --scrim-bottom: linear-gradient(180deg, rgba(0,0,0,.08) 0%, rgba(0,0,0,.4) 100%);

  /* Semantic aliases */
  --text-heading: var(--red);
  --text-body: var(--ink);
  --text-muted: var(--gray-700);
  --text-on-dark: var(--white);
  --text-on-dark-muted: var(--gray-100);
  --link: var(--red);
  --link-hover: var(--ink);
  --surface-page: var(--white);
  --surface-subtle: var(--gray-50);
  --surface-card: var(--gray-100);
  --surface-dark: var(--dark);
  --border-subtle: var(--gray-500);
  --focus-ring: var(--red);
}
```

### Usage

- Red is for things the user can act on or must notice: primary buttons, links, active nav item, selected tab, checked controls, page/section titles. Keep it under roughly 10% of any screen; if everything is red, nothing is.
- Body text is `--ink`, secondary text `--gray-700`, tertiary `--gray-600`. `--gray-500` fails contrast for text on white; use it for borders and disabled states only.
- Default page ground is white. Use `--gray-50` behind content panels in dense app layouts, and `--gray-100` for cards, table headers and hovered rows.
- Dark surfaces (`--dark`) are for the sidebar, footer or a single emphasis band, not for whole screens. There is no dark mode in the brand; do not build one unless asked.

### Status colours (application extension)

The brand has one green and no amber or blue. Status is communicated by colour **plus** icon **plus** text, never colour alone.

| State   | Text / icon colour | Ground      | Icon                          |
| ------- | ------------------ | ----------- | ----------------------------- |
| Success | `--success`        | `--gray-100`| `bi-check2` / `bi-check-circle` |
| Error   | `--red-deep`       | `--gray-100`| `bi-exclamation-circle`       |
| Warning | `--ink`            | `--gray-100`| `bi-exclamation-triangle`     |
| Info    | `--gray-700`       | `--gray-100`| `bi-info-circle`              |
| Neutral / draft | `--gray-600` | `--gray-100` | none or `bi-dash-circle`   |

Errors use `--red-deep` so they read as distinct from interactive red. Never add amber, yellow or blue to cover warning/info.

## Typography

Fonts: copy `GraphikRegular.otf`, `GraphikMedium.otf`, `GraphikSemibold.otf` from the design system's `assets/fonts/` into this project (e.g. `public/fonts/`).

```css
@font-face { font-family: "Graphik"; src: url("/fonts/GraphikRegular.otf") format("opentype");  font-weight: 400; font-display: swap; }
@font-face { font-family: "Graphik"; src: url("/fonts/GraphikMedium.otf") format("opentype");   font-weight: 500; font-display: swap; }
@font-face { font-family: "Graphik"; src: url("/fonts/GraphikSemibold.otf") format("opentype"); font-weight: 600; font-display: swap; }

:root {
  --font-sans: "Graphik", system-ui, sans-serif;
  --weight-regular: 400;   /* long prose, captions, help text */
  --weight-medium: 500;    /* body default, UI labels, buttons, table cells */
  --weight-semibold: 600;  /* headings, emphasised values */
}

body { font-family: var(--font-sans); font-weight: 500; color: var(--ink); font-size: 16px; line-height: 1.5; }
```

Only weights 400, 500 and 600 exist. Do not use `font-weight: bold` (700) or `font-style: italic`; the browser will synthesise them badly. Use 600 for `<strong>` and `<b>`.

### Scale

| Token            | Size   | Weight | Use in an app |
| ---------------- | ------ | ------ | ------------- |
| `--text-hero`    | 60px (32px mobile) | 600 | Marketing/landing or login hero only |
| `--text-subtitle`| 42px (28px mobile) | 600, red | Page title on overview/dashboard pages |
| `--text-1`       | 40px   | 600    | Rare; large empty-state headline |
| `--text-2`       | 32px   | 600    | Page title (standard app page) |
| `--text-3`       | 28px   | 600    | Section heading within a page |
| `--text-4`       | 24px   | 600    | Card / panel title, modal title |
| `--text-5`       | 20px   | 600    | Sub-section, drawer title |
| `--text-6-1`     | 18px   | 500    | Lead paragraph, button text (lg) |
| `--text-6`       | 16px   | 500    | Body, inputs, buttons, table cells |
| `--text-7`       | 13px   | 500    | Eyebrows, tags, breadcrumbs, metadata, help text |
| `--text-8`       | 12px   | 400    | Copyright, legal, timestamps in dense lists |

- Headings: page titles are red (`--text-heading`); card and panel titles are `--ink`.
- Eyebrow + title lockup: a 13px one-word label in `--gray-700` above a red title. Use it on overview pages and major sections (e.g. eyebrow "Projects", title "All projects").
- Line height: 1.2 for headings, 1.5 for body. Use `text-wrap: pretty` on paragraphs and `text-wrap: balance` on headings.
- Tabular data: add `font-variant-numeric: tabular-nums` to numeric columns.

## Spacing and layout

Spacing follows the Bootstrap 5 scale.

```css
:root {
  --space-1: 4px;  --space-2: 8px;  --space-3: 16px;
  --space-4: 24px; --space-5: 48px; --space-6: 70px;
  --gutter-page: 48px;         /* 16px below 768px */
  --grid-gap: 24px;
  --grid-gap-lg: 48px;
  --header-height: 72px;       /* app top bar; marketing pages offset 107px */
}
```

- Page gutter is 48px on desktop, 16px on mobile.
- Grid gap is 24px. Use 48px only for loose logo or illustration grids.
- Use flex/grid with `gap` for all sibling spacing; avoid per-element margins.
- The brand's signature layout is a 4/8 split: title, description and primary action in the left third; content in the right two-thirds. Use it for settings pages, detail pages and onboarding steps.
- Dense app screens (tables, dashboards) can use the full width, but keep the 48px gutter.

### App shell

- **Top bar**: white, 72px tall, red NIFTIT wordmark (`niftit-red.png`) at left, ~32px tall. `--shadow-nav` appears only once content scrolls beneath it. User menu and global search at right.
- **Sidebar (optional)**: `--dark` ground, 240–264px wide, white 16px/500 labels with Bootstrap Icons. Active item: white text with a 4px red left rail (`--red`) and a slightly lighter ground (`rgba(255,255,255,.06)`). Hover: text turns red.
- **Content area**: `--gray-50` ground with white or `--gray-100` panels, or plain white for simple pages.
- **Breadcrumbs** at 13px above the page title on nested pages.

## Shape

```css
:root {
  --radius-none: 0;
  --radius-pill: 50rem;       /* filter chips only */
  --radius-thumb: 6px;        /* image thumbnails only */
  --border-hairline: 1px;
  --border-accent-bar: 3px;   /* red bar beside a title */
  --border-accent-rail: 4px;  /* accordion / selected-row / active-nav rail */
  --border-card-top: 5px;     /* red top edge on a feature card */

  --clip-hex: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);
  --clip-wedge-bottom: polygon(0 0, 100% 0, 100% 100%, 0 95%);
  --clip-wedge-top: polygon(0 0, 100% 5%, 100% 100%, 0 100%);
  --clip-trapezoid-left:  polygon(0 20%, 100% 0, 100% 100%, 0 80%);
  --clip-trapezoid-right: polygon(0 0, 100% 20%, 100% 80%, 0 100%);
}
```

- Everything square, with two exceptions: pill-shaped filter chips and 6px-radius image thumbnails.
- **Hexagon**: the logo shape. Use it for step indicators, carousel dots and loading indicators. Never use round dots for these.
- **Wedge**: a 5–10% diagonal shear on a band's top or bottom edge. Use it on marketing-style surfaces inside the app (login, onboarding, empty dashboard hero, report covers). Do not wedge cards, tables or form panels.
- **Accent bars**: 3px red bar beside a key title; 4px left rail for open accordion items and selected list rows.

## Elevation

Exactly three effects exist. Do not invent more.

```css
:root {
  --shadow-button: 0 2px 2px rgba(0,0,0,.25), 0 1px 3px rgba(0,0,0,.1),
                   0 1px 2px rgba(0,0,0,.06), inset 0 -3px 0 rgba(0,0,0,.25);
  --shadow-nav: 0 1px 10px rgba(0,0,0,.4);
  /* --scrim-bottom (see Colour) for text over images */
}
```

- `--shadow-button` is the signature: a soft drop with an inset 3px bottom lip so buttons look pressed-in. Apply it to solid buttons.
- `--shadow-nav` is for the docked top bar, and is acceptable for floating layers (dropdown menus, popovers, toasts, modals) since these need separation.
- Cards and panels get no shadow. Separate them by ground colour (`--gray-100` on white, or white on `--gray-50`).

## Motion

```css
:root {
  --dur-fast: .15s;   /* opacity */
  --dur-quick: .2s;   /* image scale */
  --dur-base: .3s;    /* colour swaps */
  --dur-flip: .6s;    /* header dock, drawers, card flips */
  --dur-slow: 1s;     /* AnimatedButton border travel */
  --ease-standard: ease-in-out;
  --ease-out: ease;
}
```

- Hover: colour change over `--dur-base`.
- Image thumbnails scale **down** to 0.95 on hover over `--dur-quick`. This is the only hover transform.
- Modals and drawers fade (`--dur-fast`) and drawers slide in over `--dur-flip`. Nothing animates in on scroll; nothing scales up.
- Respect `prefers-reduced-motion: reduce` by removing transforms and keeping only opacity changes.

## Components

The design system ships React recreations of the website components. Use them where they fit; for app patterns, build new components that follow the rules below.

### From the design system

| Component | Use in an app |
| --- | --- |
| `Button` | All actions. Variants `primary` / `dark` / `light` / `outline` / `gray`; sizes `sm` / `md` / `lg`; optional `icon` / `iconAfter`. |
| `AnimatedButton` | One hero CTA per page at most (login, onboarding). Border dash travels the perimeter on hover. |
| `SectionHeading` | Eyebrow + red headline lockup for page and section titles. |
| `Wedge` | Diagonal band for hero/onboarding surfaces. |
| `TagList` | Inline tags separated by `&bull;`, 13px. |
| `FilterChip` | Removable pill filters above lists and tables. |
| `TextField` | Text inputs and textareas, with leading icon and clearable options. |
| `Checkbox` | Square checkbox, red when checked. |
| `Accordion` | FAQ, collapsible settings groups. 4px left rail: gray closed, red open. |
| `ProjectFilter` | Pattern reference for faceted filter panels. |
| `BreadCrumbs` | Nested page location, 13px. |
| `Pagination` | Table and list paging with Font Awesome angles. |
| `AsideNavigation` | Pattern reference for in-page or settings sub-navigation. |
| `SiteHeader` / `MegaMenu` / `SiteFooter` | Public/marketing pages of the app only. |
| `ServiceCard` / `ProjectCard` / `BlogPostCard` / `ProfileCard` | Content grids (resources, case studies, team/people directories). |
| `StatBlock` | KPI tiles: loose number ("100+") over a label. |
| `HexIndicators` | Carousel and step indicators. |
| `Testimonial`, `SubscribePopup` | Marketing surfaces only. |

### Buttons

- **Primary**: red ground, white text, `--shadow-button`. Hover: black ground. One primary per view.
- **Dark (secondary)**: `--dark` ground, white text. Hover: red ground.
- **Outline (tertiary)**: transparent, 1px red border, red text. Hover: red ground, white text.
- **Light**: white ground, ink text (for use on red or dark grounds). Hover: red ground, white text.
- **Destructive confirm**: `--red-deep` ground, white text, always with a confirm step and explicit label ("Delete Project", not "OK").
- Padding: `sm` 6px 16px, `md` 10px 24px, `lg` 16px 48px. Text 16px/500 (18px for `lg`). Title Case labels.
- Disabled: `--gray-100` ground, `--gray-500` text, no shadow, `cursor: not-allowed`.
- There is no pressed/active state; the inset lip already implies it.

### Forms

- Inputs: white ground, 1px `--gray-500` border, 0 radius, 44px min height, 16px text, 12px horizontal padding.
- Label above the field, 13px/500 `--ink`. Help text below, 13px/400 `--gray-700`.
- Focus: border becomes `--red`, plus `outline: 2px solid var(--focus-ring); outline-offset: 2px` for keyboard focus (`:focus-visible`).
- Error: border `--red-deep`, message below in 13px `--red-deep` with `bi-exclamation-circle`.
- Selects, date pickers and comboboxes follow the input style; dropdown panels are white, square, `--shadow-nav`.
- Checkboxes and radios are square/circle native shapes tinted red (`accent-color: var(--red)`) or the design system `Checkbox`.
- Toggles: square track (0 radius), red when on.

### Tables (application extension)

- Header row: `--gray-100` ground, 13px/600 `--gray-700` labels, Title Case.
- Body rows: white, 16px/500 `--ink`, 1px `--gray-100` bottom dividers (use `--gray-500` only where stronger separation is needed), 48–56px row height.
- Hover row: `--gray-100` ground. Selected row: 4px red left rail.
- Primary cell (record name) is a red link; hover turns ink.
- Row actions: icon buttons (`bi-three-dots`, `bi-pencil`, `bi-trash`) in `--gray-700`, turning red on hover, each with an `aria-label` and tooltip.
- Filters above the table as `FilterChip`s with a "Clear all" link; search via `TextField` with `bi-search`.

### Cards and panels

- `--gray-100` ground on white pages (or white on `--gray-50`), 24px padding, no border, no shadow, no radius.
- Title 24px/600 ink; clickable card titles are red and turn ink on hover.
- Feature/highlight card: 5px `--red-dark` top edge.
- Image thumbnails: 6px radius, scale to 0.95 on hover.

### Badges and tags

- Square, 13px/500, 2px 8px padding, `--gray-100` ground, text colour per status table above, leading icon.
- Count badges on nav items: red ground, white 12px/600 text, square.

### Tabs

- Text tabs, 16px/500 `--gray-700`. Active: `--ink` text with a 3px red bottom bar. Hover: red text.

### Modals and drawers

- White, square, `--shadow-nav`, backdrop `--overlay-dark`. No blur.
- Title 24px/600 ink, close with `&times;` or `bi-x-lg` at top right.
- Footer actions right-aligned: secondary (outline or dark) then primary.

### Toasts and inline alerts

- White ground, 4px left rail in status colour (`--success`, `--red-deep`, `--ink`, `--gray-700`), status icon, 16px message, `&times;` dismiss.
- Toasts stack bottom-right, `--shadow-nav`, auto-dismiss after 5s except errors.

### Loading, empty and error states

- Loading: a pulsing hexagon (`--clip-hex`, red, opacity 0.4 to 1, `ease-in-out`) or skeleton blocks in `--gray-100`. No spinning circles.
- Empty state: a brand illustration (Discovery, Requirement, Creative, Testing) at ~160px, a 24px/600 title, one sentence of 16px/400 body, and one primary button.
- Page-level error: same layout as empty state, title in `--ink`, with a "Try again" button.

## Icons

Load both icon fonts from the CDN. Do not hand-draw SVG icons.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.3/font/bootstrap-icons.css">
<link rel="stylesheet" href="https://use.fontawesome.com/releases/v6.3.0/css/all.css">
```

- **Bootstrap Icons** for UI and actions: `bi-search`, `bi-download`, `bi-arrow-right-short`, `bi-calendar`, `bi-check2`, `bi-pencil`, `bi-trash`, `bi-gear`, `bi-person`, `bi-bell`, `bi-funnel`, `bi-x-lg`, `bi-three-dots`, `bi-chat-left-heart`, `bi-sticky`.
- **Font Awesome** for chevrons, hamburger and social: `fas fa-angle-right`, `fa-solid fa-angle-left`, `fa-solid fa-angles-right`, `fa fa-bars`, `fa-brands fa-linkedin`.
- Pick one library per role and stay consistent (Bootstrap Icons for actions, Font Awesome for directional chevrons).
- Icons sit inline at the surrounding font size and inherit `currentColor`. Icon-only buttons need an `aria-label` and a visible tooltip.
- Bulleted lists in rich text use red `bi-arrow-right-circle` as the bullet.
- Allowed unicode: `&bull;` as a tag separator and `&times;` for close. No other unicode glyphs or emoji as icons.
- Brand service icons (SVG, ~48px) from the design system `assets/icons/`: `consulting-icon`, `design-icon`, `development-icon`, `networking-icon`, `professional-marketplace`, `containerized-applications`, `mail-verse`, `face-very-satisfied`.
- Microsoft technology marks (`assets/tech/`): Microsoft 365, SharePoint, Azure, Teams, Power Automate, Power Apps, Power BI, Dynamics 365. Render at 50×50 (24×24 inline), unaltered.

## Imagery

- **Logo**: `niftit-red.png` on white/light grounds, `niftit-white.png` on red, dark or photographic grounds. Do not recolour, stretch or add effects. Keep clear space at least equal to the logo height around it.
- **Photography**: cool, desaturated offices, screens and meeting rooms. Never show raw full-bleed: place under `--overlay-red` (80% red) or a dark wash, or clip with a wedge. No grain, duotone or warm filters.
- **Illustrations**: flat red-and-gray line drawings (`assets/illustrations/`: Discovery, Requirement, Creative, Testing). Use for empty states, onboarding and help panels. Do not mix in third-party illustration styles.
- **Texture**: the pale hexagon watermark (`assets/bg/side-background.png`) bled off the left edge at ~35% width, on at most one surface per screen (e.g. login or dashboard header).
- **Avatars**: square crops, no radius, `--gray-100` placeholder with initials in 13px/600 `--gray-700`.
- Use placeholders rather than generated or stock imagery when real assets are missing, and flag them for replacement.

### Assets to copy into this project

From the NIFTIT Design System (`assets/`), copy only what the app uses, e.g. into `public/brand/`:

- `fonts/GraphikRegular.otf`, `fonts/GraphikMedium.otf`, `fonts/GraphikSemibold.otf`
- `logo/niftit-red.png`, `logo/niftit-white.png`, `icons/favicon-32x32.png`
- `illustrations/Discovery.svg`, `Requirement.svg`, `Creative.svg`, `Testing.svg`
- `bg/side-background.png` (hex watermark), `bg/top-banner-bg.jpeg` (hero photo)
- `tech/*` as needed for integration screens

## Copy and voice

- Speak as "we" to "you". Declarative, matter-of-fact, slightly formal, full sentences.
- Title Case for page titles, headings, buttons, tabs and table headers. Sentence case for body, help text, toasts and errors.
- Button labels are verbs: "Save Changes", "Create Project", "Download Report", "Contact Us", "Learn more". Avoid "OK", "Submit", "Click here".
- Error messages say what happened and what to do: "We couldn't save your changes. Check your connection and try again."
- Product names are spelled in full and capitalised exactly: Microsoft 365, SharePoint, Teams, Azure, Power Automate, Power Apps, Power BI, Dynamics 365, SPFx.
- Use bold mid-sentence to carry the key phrase instead of pull-quotes or callout boxes.
- Marketing-style numbers are loose ("100+", "Over 50"). Operational data in the app (counts, dates, amounts) is exact.
- At most one exclamation mark per screen. No emoji.

## Accessibility

- Text contrast at least 4.5:1. Red `#E41513` on white passes (about 6:1); white on red passes. `--gray-500` text on white does not pass; do not use it for readable text.
- Every interactive element has a visible `:focus-visible` state (2px red outline, 2px offset).
- Minimum hit target 44×44px on touch layouts.
- Never rely on red alone to signal state; pair with an icon, text or the rail/bar shape.

## Don't

- Don't add rounded corners, card shadows, borders on cards, or gradients.
- Don't add a second accent colour, including for charts. Charts use red for the primary series and the gray ramp (`--ink`, `--gray-700`, `--gray-600`, `--gray-500`) for others; use `--red-dark` / `--red-deep` only for adjacent red series.
- Don't use round dots for indicators; use hexagons.
- Don't use lift-on-hover, scale-up, bounce or scroll-triggered animation.
- Don't use blur or glass effects.
- Don't use italic, bold (700) or light weights, or any font other than Graphik.
- Don't use emoji or unicode symbols as icons.
