import * as fs from 'node:fs';
import * as path from 'node:path';

type Stats = { medianMs: number; p95Ms: number; n: number };
type Suite = { name: string; realistic: Stats; large: Stats };
type Payload = { label: string; capturedAt: string; suites: Suite[] };

const root = path.resolve(__dirname, '../..');
const before = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'benchmark-before.json'), 'utf8'),
) as Payload;
const after = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'benchmark-after.json'), 'utf8'),
) as Payload;

const afterByName = new Map(after.suites.map((s) => [s.name, s]));
const rows = before.suites.flatMap((suite) => {
  const next = afterByName.get(suite.name);
  if (!next) return [];
  return (['realistic', 'large'] as const).map((size) => {
    const beforeMs = suite[size].medianMs;
    const afterMs = next[size].medianMs;
    const speedup = afterMs > 0 ? beforeMs / afterMs : Number.POSITIVE_INFINITY;
    return {
      name: suite.name,
      size,
      beforeMedianMs: beforeMs,
      afterMedianMs: afterMs,
      beforeP95Ms: suite[size].p95Ms,
      afterP95Ms: next[size].p95Ms,
      speedupNx: speedup,
      reached100x: speedup >= 100,
    };
  });
});

const out = {
  beforeCapturedAt: before.capturedAt,
  afterCapturedAt: after.capturedAt,
  rows,
};
fs.writeFileSync(path.join(__dirname, 'benchmark-comparison.json'), JSON.stringify(out, null, 2));

const lines = [
  '| Path | Size | Before median (ms) | After median (ms) | Speedup |',
  '| --- | --- | ---: | ---: | ---: |',
  ...rows.map(
    (row) =>
      `| ${row.name} | ${row.size} | ${row.beforeMedianMs.toFixed(3)} | ${row.afterMedianMs.toFixed(3)} | ${row.speedupNx.toFixed(2)}x${row.reached100x ? ' ✅' : ''} |`,
  ),
];
fs.writeFileSync(path.join(__dirname, 'benchmark-comparison.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
void root;
