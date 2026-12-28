# Motion and media

- **Icon transitions.** Keep the copy button and focus in place as the symbol changes. Announce the actual result independently of the animation.
- **Interruption.** Reverse a menu while it opens. Start from the current visual position and honour the latest intent. Check that a stale completion callback cannot reopen the menu or steal focus.
- **Stagger.** Measure time to the last usable item. A 20 ms stagger across 50 items adds 980 ms. Cap the delay or reveal frequent controls together.
- **Exit.** Dismiss incidental content promptly and drop entrance delays. Preserve enough movement to explain where an object went when location matters. Restore focus appropriately when a dialog closes.
- **First frame.** Reserve media dimensions and choose a poster that matches the opening composition. Test with playback blocked for blank frames, layout shifts and missing information.
- **Playback control.** Give persistent automatic motion a reachable pause control. Keep the user’s pause choice through unrelated updates.
- **Reduced motion.** Define a complete resting state with readable colours and available actions. Remove unnecessary travel and autoplay. Test that completion does not depend on an animation event that no longer fires.
- **Loading priority.** Prioritise the first meaningful image and defer distant media. Check the actual loading order when possible. Keep the task usable on a slow connection or after an asset fails.
