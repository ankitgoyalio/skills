# Typography

- **Optical sizes.** If display lettering loses definition in a caption, use the family’s text cut or optical sizing axis. Inspect the actual fallback face while fonts load.
- **Tracking.** When a heading shrinks on mobile, check whether tight desktop spacing makes letters touch.
- **Leading.** Test a wrapped headline and a paragraph separately. Give small sustained reading enough space to find the next line. Keep a headline together without clipping accents.
- **Wrapping.** Try balanced lines for short headings and `text-wrap: pretty` for awkward paragraph endings. Keep a short unit like “20 GB” together when it fits. Release forced breaks if they cause overflow or brittle translations.
- **Rendering.** Check small, light text on the target platform. Compare native smoothing with grayscale only where supported. Keep the default if thinning the strokes reduces legibility.
- **Changing figures.** Use tabular digits for timers and aligned values. Test rollover with an extra digit, sign or currency symbol and reserve room for the widest result.
- **Language.** Check the actual script, font fallback, line metrics and reading order. Preserve joining behaviour in connected scripts. Mirror directional controls where their meaning follows reading direction.
