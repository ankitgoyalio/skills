# Is a retry safe?

Retry only the portion confirmed both unapplied and no longer running.

- **Check the target.** Even a failed run can leave partial changes. Preserve what already took effect.
- **Check the run.** A remote job can outlive its local process. Reattach to active work or monitor it.

If either check is inconclusive, explain the uncertainty and continue only independent work. Investigate repeated failures before another attempt.
