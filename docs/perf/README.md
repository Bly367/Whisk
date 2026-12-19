# Performance evidence

| Artifact | Purpose |
| --- | --- |
| `benchmark-before.json` / `benchmark-after.json` | Median + p95 timings from `npm run perf:bench -- <label>` |
| `benchmark-comparison.md` | Side-by-side Nx table |
| `floor-proofs.md` | Invariants + lower bounds for every path under 100× |
| `__tests__/perfFloorProofs.test.ts` | Executable counterexamples for those floors |
| `cleanup-delta.json` | File/LOC cleanup accounting |
| `tool-timings.json` | Typecheck / lint / Jest process timings (startup floor) |

Reproduce:

```bash
npm run perf:bench -- before   # only meaningful on the pre-optimization commit
npm run perf:bench -- after
npx tsx docs/perf/compareBenchmarks.ts
npm test -- __tests__/perfFloorProofs.test.ts
```
