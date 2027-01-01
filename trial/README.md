# Is the operator doing less work?

Test one specific change against the current process. The [example](towels.json) uses task **t041**, folding and sorting towels. The numbers are invented to show why a faster operator is not necessarily a faster station. No robot, service or paid API is required for the example.

## Before the first run

1. Copy the JSON outside the repository. Choose a task ID from the [catalog](../public/catalog.json). Set the source, unit, method names and a protocol. Include method versions, the start and stop signals, the cutoff for failures, and a check someone else could repeat.
2. Fix the sample size and case mix before looking at results. For towels, use matched piles with the same size, fabric, initial presentation and destination mix. Randomize which method goes first within each pair. Reset the workspace, keep the operator and acceptance criteria fixed, and record deviations. Use equipment only under the site's approved operating procedure.
3. For each batch, start one wall clock and track one operator's occupied time in three non-overlapping buckets. Include setup, required supervision, inspection, resets and manual fallback. If the operator can leave and do something else, that interval counts only toward elapsed time. Count each interval once. Do not combine multiple workers or overlapping batches in this model.
4. Count each original item at most once at final inspection. A successful retry contributes **one** acceptance, not a new attempt. Log every intervention even if it fails. At the cutoff, record unresolved items as not accepted and keep their time. Do not discard a failed pair. When feasible, have a reviewer check outputs without knowing the method.
5. Run from the repository root, replacing the example path with the copy. Choose fresh output paths; shell redirection overwrites files.

```sh
node trial/report.js trial/towels.json
node trial/report.js trial/towels.json --html > report.html
node --test
```

The first command prints unrounded JSON, the second writes an offline report for viewing or printing, and the last runs the tests. Invalid input exits nonzero with a diagnostic on stderr. No uploads or writes to the catalog. Use anonymous IDs and short reason labels; keep customer data, credentials and private records out of every field.

## Input reference

| Field | Meaning |
| --- | --- |
| `task`, `source` | Existing catalog ID; exactly `synthetic` (invented), `simulation` (simulator output) or `observed` (recorded field runs). The label is supplied, not verified. |
| `unit`, `protocol`, `baseline`, `candidate` | Plural unit label, procedure and distinct method names. All text fields are nonempty and single-line. |
| `pairs` | Nonempty array. Each entry has a unique text `id`, a positive integer `units` per method and two run objects: `baseline` and `candidate`. |
| Run: `accepted`, `elapsed` | Final accepted count from zero to `units`; total wall seconds including failures, greater than zero. |
| Run: `setup`, `routine` | Nonnegative operator seconds preparing the batch and performing normal work, respectively. |
| Run: `interventions` | Array of `{"reason":"reset","seconds":15}` events, each with positive operator seconds. Use `[]` for none. Match reason labels exactly across runs. |

All fields are required; unknown keys are rejected. Times are whole seconds. For very fast processes, measure a larger batch rather than rounding each item. The three operator buckets together cannot exceed elapsed time.

## Read the result

- **Throughput** = 3,600 × total accepted / total elapsed seconds. This weights by time instead of averaging batch rates. Includes manually recovered items, so it does not measure autonomous success.
- **Operator seconds saved per unit** = (baseline occupied seconds − candidate occupied seconds) / total units per method. Positive means time freed. **Elapsed seconds added** is candidate minus baseline; positive means slower. If either method fails to deliver every item, the comparison is `null`. Inspect accepted counts and raw times instead.
- **Sensitivity** repeats the savings calculation leaving out each whole pair in turn. A range spanning zero means removing one batch can erase or reverse the apparent gain. There is no range with one pair. This is not a statistical confidence interval.
- **Next experiment:** the sample candidate takes 1,000 seconds versus 800 manually. Even eliminating all 130 seconds of double-pick recovery, if each second removed also cut wall time by one second, would leave a 70-second gap. Check where the rest of the station time goes before buying hardware. Recovery time can overlap machine time; measure again rather than assuming that subtraction holds.

For a non-robotics example, compare manual invoice routing with an AI-assisted queue on matched, anonymized test sets (t065). Count only correctly routed invoices, include verification as routine work and label corrections such as “wrong account.” Keep the test disconnected from actual payment systems.

Report sample selection, rejected items, operator constraints and all costs separately when sharing results. Freed time is not necessarily reusable in short intervals, and neither rate predicts profit or willingness to pay.
