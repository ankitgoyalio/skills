# Visual measurements

For images, label inferred fonts, underlying colours and spacing rules as estimates. For live pages, compare computed styles and rendered bounds before attributing a value to a component.

| Aspect | Evidence |
| --- | --- |
| Layout | Bounds, columns, gutters, margins, padding, baselines, overlap and alignment. Separate whitespace inside artwork from layout spacing |
| Typography | Role, family, size, weight, line height, tracking, casing, line length and wrapping. Separate live type from wordmarks and declared stacks from rendered fonts |
| Colour | Foreground and background pairs, accent roles, opacity, gradients, states and themes. Distinguish artwork from interface colours |
| Surfaces | Edges, dividers, radii, shadows, blur, depth and transparency. Attribute effects to image or container |
| Icons | Silhouette, stroke, fill, optical size, alignment, labels and state changes |

## Extract design tokens

For each semantic role, report name, value with units, source location, state, theme or viewport and evidence quality in a table or requested structured format. Preserve declared names. Mark proposed names independently of value certainty.

Verify recurrence before inferring a scale. Keep one-offs local, distinguish roles sharing a value and record contextual overrides. For fluid values without a known formula, pair samples with widths.
