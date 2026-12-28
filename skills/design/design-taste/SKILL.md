---
name: design-taste
license: MIT
description: Design or refine a user interface, or critique its visual hierarchy and interactions from screenshots or a working build.
---

# Design taste

1. **Trace the task.** What must users notice first, do next and still find if something goes wrong? For a new screen, choose the focal point. For an existing one, locate the first competing cue.
2. **Read the guides that match the decisions in scope.**
   - [Layout](references/layout.md) for hierarchy, grouping, density, image crops, safe areas or viewport changes.
   - [Typography](references/typography.md) for reading, wrapping, localisation or changing numbers.
   - [Surfaces](references/surfaces.md) for colour, contrast, edges, corners or icon alignment.
   - [Controls and semantics](references/controls.md) for targets, focus, action states, accessible names, image descriptions or document structure.
   - [Motion and media](references/motion.md) for transitions, playback or loading.
3. **Resolve the trade-off.**
   - **Read-only critique.** Rank findings by task impact. Tie each correction to evidence and flag behaviour a screenshot cannot establish.
   - **Implementation.** Compare alternatives on the same content. Apply the change that improves the task while preserving product conventions. Recheck the affected states and report any verification gaps.
