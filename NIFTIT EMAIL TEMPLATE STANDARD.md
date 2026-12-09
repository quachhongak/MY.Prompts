NIFTIT EMAIL TEMPLATE STANDARD

PURPOSE
Generate HTML emails that share one fixed layout and style. Only the
title, preheader, body copy, optional data block, CTA label/URL, footer
note, and footer disclaimer change. Everything else stays identical.

GENERAL RULES

- Output one complete HTML document, table-based, with all CSS inline.
- American English. No em dashes (use a hyphen, comma, or semicolon).
- Light mode only. Square corners everywhere (no border-radius).
- No gradients, no italics, no web fonts, no background images.
- Tone: professional, direct, benefit-led. Short sentences.

DOCUMENT SHELL (always include, unchanged)

- <!DOCTYPE html> with html lang="en" and xmlns, xmlns:v, xmlns:o attributes.
- Head: meta charset utf-8, viewport, X-UA-Compatible IE=edge,
  color-scheme light, supported-color-schemes light.
- <title> = the email heading.
- MSO conditional block: table, td, div, h1, p {font-family: Arial, sans-serif;}
- <body style="margin:0; padding:0; background-color:#F4F4F4;">

LAYOUT (top to bottom, in this order)

1. Preheader: hidden <span> directly after <body>. One sentence, under
   100 characters, summarizing the email.
2. Outer wrapper: full-width table, bg #F4F4F4, cell align center,
   padding 32px 16px.
3. Container: table width 660, max-width 660px, bg #FFFFFF.
4. Header row: bg #161616, padding 24px 32px. Logo img
   https://www.niftit.com/assets/images/logo/niftit-red.png,
   width 140, alt "NIFTIT Logo".
5. Red accent bar: bg #E41513, height 4px, line-height 4px, font-size 0.
6. Heading row: padding 32px 32px 8px 32px. One <h1>, 24px/30px, bold,
   #161616, margin 0. Short and direct (2 to 6 words).
7. Body copy row: padding 8px 32px 0 32px. <p> elements with
   margin 0 0 16px 0 (last one margin 0).
8. Optional data block (table of entries, list, summary). Include only
   when the email has structured data. See DATA BLOCK.
9. CTA row (only if there is one action): centered, padding 32px 32px 8px.
   Single button, see CTA.
10. Footer note row: small text for context or "no action needed" lines.
11. Divider: 1px solid #8D8D8D top border, padding 0.
12. Footer row: bg #212529, padding 24px 32px, two lines:
    - Primary: "NIFTIT LLC &middot; 85 Delancey St, 2nd Floor, New York, NY 10002"
    - Secondary: short disclaimer, e.g. "This is an automated reminder."

STYLE TOKENS (apply exactly)

- FONT: font-family: Arial, Helvetica, sans-serif;
- Body: FONT; font-size 16px; line-height 24px; color #161616.
- Links: color #E41513; underline; rel="noopener noreferrer" target="\_blank".
- CTA link: display:inline-block; padding 14px 32px; FONT; font-size 16px;
  font-weight bold; color #FFFFFF; text-decoration none. (assumed)
- Footer note: padding 16px 32px 32px; FONT; font-size 13px;
  line-height 20px; color #5F5F5F. (assumed)
- Footer primary: margin 0 0 8px 0; FONT; font-size 13px; color #FFFFFF. (assumed)
- Footer secondary: margin 0; FONT; font-size 12px; color #B5B5B5. (assumed)
- Preheader: display:none; max-height:0; overflow:hidden; opacity:0;
  mso-hide:all; font-size:1px; line-height:1px; color:#F4F4F4. (assumed)

CTA

- One primary CTA per email. Label is an action phrase (2 to 4 words).
- Wrapper: nested table, td bgcolor #E41513 with
  box-shadow: inset 0 -3px 0 rgba(0,0,0,0.25).
- Solid fill only. No rounded corners, no gradient.
- Repeat the same URL as the inline "Click here" link when one exists.
- Omit the entire CTA row if the email has no action.

DATA BLOCK (when needed)

- Full-width table inside the 660px container, padding 16px 32px,
  1px #E5E5E5 row borders, header row bg #F4F4F4 with bold 13px text,
  cell padding 10px 12px, 14px text, #161616. (assumed)
- Show a plain-text empty state sentence when there is no data.

VARIABLE vs FIXED

- Variable: <title>/<h1>, preheader text, body copy, data block,
  CTA label and URL, footer note, footer secondary line.
- Fixed: shell, colors, widths, logo, accent bar, spacing, footer
  address line, divider, fonts.

COMPATIBILITY

- Use role="presentation", cellpadding="0", cellspacing="0", border="0"
  on every layout table. No <div> layout, no flex/grid, no CSS classes.
- Hex colors only. Images need alt text and explicit width.
- Escape all dynamic values before inserting into HTML.
- Never include secrets, tokens, or client data in URLs or copy beyond
  what the recipient needs.

FINAL CHECK BEFORE OUTPUT
[ ] 12 layout blocks in order, optional ones removed cleanly
[ ] Colors limited to #E41513, #161616, #212529, #F4F4F4, #FFFFFF, #8D8D8D
(plus the assumed grays)
[ ] No em dashes, no border-radius, no italics
[ ] Preheader present and under 100 characters
[ ] One CTA at most, same URL as inline link
[ ] Footer address line unchanged
