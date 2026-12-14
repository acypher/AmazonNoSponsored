# Amazon Results No Sponsored

Hides sponsored products only when the same Amazon product ID (ASIN) also appears
in an unsponsored search result on the current page. Unique sponsored listings keep
their original Sponsored label. Unknown identities stay visible.

Sponsored carousels and sections are checked product by product. Duplicate entries
are hidden; unique or unidentified entries remain with the section's Sponsored
label. The entire section is hidden only when every entry has an organic match.
Shop Haul remains hidden as a separate preference.

Elements are hidden with CSS, never removed. Decisions are recomputed as Amazon
loads or reuses cards, including restoring an ad if its organic counterpart goes
away. Ads may be visible briefly while organic matches are determined.

## Install locally in Chrome

1. Open `chrome://extensions` and enable Developer mode.
2. Load unpacked and select this folder.
3. Refresh Amazon search tabs after reloading the extension.

## Tests

Run `npm install` and `npm test`.

## Files

- `src/rules.js`: sponsorship, product identity, section boundaries and deduplication.
- `src/content.js`: stylesheet and dynamic reconciliation.
- `manifest.json`: browser metadata and content scripts.
- `safari/`: synchronized Safari resources and project.

## Publishing information

- [Store description](docs/description.md)
- [Privacy policy](docs/privacy.md)
- [Support](docs/support.md)

## Firefox retirement (1.0.6)

`retire/` is the final Firefox version. It opens a notice recommending Adblock Plus,
then removes itself when the notice tab is closed, "Remove now" is clicked, or at the
next browser start. Build it with `scripts/build-firefox-retirement.sh`, which writes
`dist/amazon-no-sponsored-1.0.6-firefox.zip`. The Chrome and Safari builds are also
numbered 1.0.6 but are unchanged from 1.0.5 and do not retire themselves.
