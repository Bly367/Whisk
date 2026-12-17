#!/usr/bin/env node
/**
 * Build summary.md + timings.json from run-flows.jsonl and build timing env files.
 */
import fs from 'node:fs';
import path from 'node:path';

const outDir = process.argv[2];
if (!outDir) {
  console.error('Usage: summarize.mjs <artifacts-dir>');
  process.exit(2);
}

const summaryPath = path.join(outDir, 'summary.jsonl');
const lines = fs.existsSync(summaryPath)
  ? fs.readFileSync(summaryPath, 'utf8').trim().split('\n').filter(Boolean)
  : [];
const flows = lines.map((line) => JSON.parse(line));

const buildTimings = {
  coldBuildSeconds: num(process.env.IOS_VERIFY_COLD_BUILD_SECONDS),
  warmBuildSeconds: num(process.env.IOS_VERIFY_WARM_BUILD_SECONDS),
  totalJobSeconds: num(process.env.IOS_VERIFY_TOTAL_SECONDS),
  prebuildSeconds: num(process.env.IOS_VERIFY_PREBUILD_SECONDS),
  podSeconds: num(process.env.IOS_VERIFY_POD_SECONDS),
  xcodebuildSeconds: num(process.env.IOS_VERIFY_XCODEBUILD_SECONDS),
};

const anyFail = flows.some((f) => f.status !== 'pass');
const md = [];
md.push(`# iOS sim verify ${anyFail ? 'FAIL' : 'PASS'}`);
md.push('');
md.push('| Flow | Status | Seconds |');
md.push('| --- | --- | ---: |');
for (const f of flows) {
  md.push(`| \`${f.flow}\` | ${f.status} | ${f.seconds} |`);
}
md.push('');
md.push('## Build timings');
md.push('');
md.push('| Step | Seconds |');
md.push('| --- | ---: |');
for (const [k, v] of Object.entries(buildTimings)) {
  if (v != null) md.push(`| ${k} | ${v} |`);
}
md.push('');
md.push('Screenshots and logs are uploaded as the `ios-sim-verify` workflow artifact.');
md.push('');

fs.writeFileSync(path.join(outDir, 'summary.md'), md.join('\n'));
fs.writeFileSync(
  path.join(outDir, 'timings.json'),
  JSON.stringify({ flows, build: buildTimings, pass: !anyFail }, null, 2),
);
console.log(md.join('\n'));

function num(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
