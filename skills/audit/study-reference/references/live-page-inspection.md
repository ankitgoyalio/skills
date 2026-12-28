# Live page inspection

Record URL, date, locale, CSS viewport and relevant state. Note emulation, zoom or personalisation where material. Distinguish resizing from physical-device testing.

Inspect the scoped regions in a visible tab, revisiting gaps after deferred media settles. Include the footer in full-page audits. Check representative styles, bounds, targets and accessibility tree entries against the rendered view.

For a full audit run both checks below. For a focused inspection run only the relevant checks.

## Responsive changes

1. Sample wide, intermediate and narrow widths. Keep height, content, zoom and interaction state stable. Track in-scope components independently, including navigation, grids, typography, media crops, controls and footer.
2. Narrow each discrete change to adjacent CSS pixel widths where practical. Recheck after transitions settle. Report both widths and states, leaving any untested interval open.
3. For continuous changes, pair values with widths. Attribute transitions to media or container queries only when confirmed in styles. Wrapping and available space can produce similar effects.

## Interaction tests

Use reversible controls and restore temporary states where practical. Stop before submissions, purchases, account changes or persistent edits.

For each key interaction, report the starting state and strongest evidence reached. Preserve discrepancies between declarations and outcomes.

| Level | Evidence | Playback example |
| --- | --- | --- |
| Visible | Appearance | Pause glyph |
| Inspected | Semantics or target | Accessible pause label |
| Tested | Trigger and immediate response | Clicking changes the label to play |
| Verified outcome | Independent effect | Slide stays fixed beyond the measured advance interval and advances after resume |

- **Menus and disclosures.** Check expanded state against visible content, keyboard access, dismissal and focus return.
- **Tabs and galleries.** Compare visible selection, programmatic selection and focus after pointer and keyboard transitions settle.
- **Motion.** Measure baseline timing before testing pause or interruption. Keep the tab visible to avoid background throttling. Test reduced motion separately where possible.
- **Links and controls.** Compare labels with accessible names, hit areas with glyphs and declared destinations with any actually visited.
