# Would this robot actually cut payroll?

**Hold off in this example.** A robot frees 15 operator hours a month but occupies the station for 50 hours instead of 40. If the manager can remove 75% of the freed time from paid shifts, the first year nets **+$180**. A 25% increase in running costs turns that into **−$360**. Keep the same shifts and the base case loses **$3,060**. These are invented numbers, not a customer result.

**Proposed service: $350 once for one task.** A site operator supplies anonymized [matched runs](../README.md), a staffing schedule and costs. One analyst checks the runs and returns a break-even review and a recommended retest within two business days of complete inputs. Equipment, installation and on-site work excluded. This is a price to test, not an established rate. The CLI is free and local. No billing.

From the repository root:

```sh
node trial/pilot/decide.js trial/towels.json trial/pilot/example.json
node --test trial/pilot/decide.test.js
```

Copy [the assumptions](example.json) and the trial outside the repo. Match task and unit. Enter monthly demand, available hours at one station after downtime, loaded hourly cost and the percentage of freed time that actually reduces paid hours. Use zero if the schedule stays fixed. Include equipment and training in setup, and incremental maintenance, energy, support and lease costs in monthly USD. Count each cost once.

The CLI uses the same measurement engine as the trial report. Incomplete work blocks estimates. Otherwise it scales occupied and elapsed seconds separately at the same batch mix. Net cash equals months × (avoided payroll − monthly cost) − setup − pilot fee. Extra operator time costs the full hourly rate. A break-even share above 100% means labor alone cannot pay for it.

Check capacity and cash first with all pairs, then omit each pair in turn. Repeat at 125% of running cost. Hold if either method exceeds available hours, any scenario nets zero or less, or observations are missing or unreplicated. A positive result warrants operator review only. Verify peak deadlines, safety, quality and actual schedule changes on another shift. This simple projection ignores financing, taxes, resale and revenue from extra capacity.
