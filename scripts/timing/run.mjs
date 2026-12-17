#!/usr/bin/env node
/**
 * Reproducible Whisk timing harness.
 *
 * Measures install (or skip), typecheck, full Jest, Metro web export,
 * Playwright cold start / first render, and hot-path microbenches.
 *
 * Usage:
 *   npm run timing
 *   node scripts/timing/run.mjs --skip-web
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');
const resultsDir = join(__dirname, 'results');
const skipWeb = process.argv.includes('--skip-web');

function nowMs() {
  return Number(process.hrtime.bigint()) / 1e6;
}

function run(command, args, extra = {}) {
  const started = nowMs();
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, CI: process.env.CI || '1', ...extra.env },
    stdio: extra.stdio ?? 'pipe',
    timeout: extra.timeout ?? 15 * 60 * 1000,
  });
  const durationMs = nowMs() - started;
  if (result.status !== 0 && !extra.allowFail) {
    const detail = [result.stdout, result.stderr].filter(Boolean).join('\n');
    throw new Error(`${command} ${args.join(' ')} failed (${result.status}):\n${detail}`);
  }
  return {
    durationMs,
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

function machineInfo() {
  const cpus = os.cpus();
  return {
    uname: `${os.type()} ${os.release()} ${os.machine()}`,
    platform: os.platform(),
    hostname: os.hostname(),
    node: process.version,
    npm: run('npm', ['-v']).stdout.trim(),
    cpuModel: cpus[0]?.model ?? 'unknown',
    cpuCount: cpus.length,
    memTotalBytes: os.totalmem(),
    memTotalGiB: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
  };
}

function measureInstall() {
  const modules = join(root, 'node_modules');
  if (existsSync(modules)) {
    return {
      skipped: true,
      reason: 'node_modules already present; install timing skipped',
      durationMs: 0,
    };
  }
  const result = run('npm', ['ci'], { timeout: 20 * 60 * 1000 });
  return { skipped: false, durationMs: result.durationMs };
}

function formatMs(value) {
  if (value == null || Number.isNaN(value)) return 'n/a';
  if (value >= 1000) return `${(value / 1000).toFixed(2)} s`;
  return `${value.toFixed(1)} ms`;
}

function printTable(report) {
  const rows = [
    [
      'install',
      report.install.skipped
        ? `skipped (${report.install.reason})`
        : formatMs(report.install.durationMs),
    ],
    ['typecheck', formatMs(report.typecheckMs)],
    ['jest.full', formatMs(report.jestMs)],
    ['metro.export.web', formatMs(report.metroExportMs)],
    [
      'web.coldStart.firstMeaningfulPaint',
      report.web?.coldStart ? formatMs(report.web.coldStart.firstMeaningfulPaintMs) : 'skipped',
    ],
    [
      'web.coldStart.firstContentfulPaint',
      report.web?.coldStart?.firstContentfulPaintMs != null
        ? formatMs(report.web.coldStart.firstContentfulPaintMs)
        : 'n/a',
    ],
    ['web.listRender.recipesTab', report.web ? formatMs(report.web.listRenderMs) : 'skipped'],
  ];
  for (const sample of report.hotPaths || []) {
    rows.push([sample.name, `median ${formatMs(sample.median)} (n=${sample.iterations})`]);
  }

  const nameWidth = Math.max(...rows.map((row) => row[0].length), 8);
  console.log('\nWhisk timing baseline');
  console.log('='.repeat(nameWidth + 42));
  for (const [name, value] of rows) {
    console.log(`${name.padEnd(nameWidth)}  ${value}`);
  }
  console.log('');
}

async function waitForUrl(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status === 200) return;
    } catch {
      // server not ready
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function withExpoWeb(fn) {
  const port = process.env.TIMING_WEB_PORT || '8081';
  const url = `http://127.0.0.1:${port}`;
  const child = spawn('npx', ['expo', 'start', '--web', '--port', port], {
    cwd: root,
    detached: true,
    env: {
      ...process.env,
      CI: '1',
      EXPO_NO_TELEMETRY: '1',
      BROWSER: 'none',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (chunk) => {
    log += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    log += chunk.toString();
  });
  try {
    await waitForUrl(url, 120000);
    return await fn(url);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${message}\n--- expo web log ---\n${log.slice(-4000)}`);
  } finally {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
    child.stdout.destroy();
    child.stderr.destroy();
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

async function ensurePlaywright() {
  const specifier = 'playwright';
  try {
    await import(specifier);
    return;
  } catch {
    console.log('Installing Playwright locally (not saved to package.json)…');
    run('npm', ['install', '--no-save', 'playwright'], { timeout: 5 * 60 * 1000 });
    run('npx', ['playwright', 'install', 'chromium'], { timeout: 10 * 60 * 1000 });
  }
}

async function main() {
  mkdirSync(resultsDir, { recursive: true });
  const report = {
    generatedAt: new Date().toISOString(),
    machine: machineInfo(),
    install: measureInstall(),
  };

  console.log('Running typecheck…');
  report.typecheckMs = run('npm', ['run', 'typecheck']).durationMs;

  console.log('Running full Jest suite…');
  report.jestMs = run('npx', ['jest', '--no-coverage']).durationMs;

  console.log('Exporting Metro web bundle…');
  const exportDir = join(root, 'dist-timing');
  report.metroExportMs = run(
    'npx',
    ['expo', 'export', '--platform', 'web', '--output-dir', exportDir],
    { timeout: 10 * 60 * 1000 },
  ).durationMs;

  const hotOut = join(resultsDir, 'hotpaths.json');
  console.log('Running hot-path microbenches…');
  const hot = run(
    'npx',
    [
      'jest',
      '--config',
      'jest.config.js',
      '--runTestsByPath',
      'scripts/timing/hotpaths.bench.ts',
      '--testMatch',
      '**/scripts/timing/*.bench.ts',
      '--no-coverage',
    ],
    { env: { TIMING_HOTPATHS_OUT: hotOut } },
  );
  report.hotPathBenchMs = hot.durationMs;
  report.hotPaths = JSON.parse(readFileSync(hotOut, 'utf8')).hotPaths;

  if (!skipWeb) {
    console.log('Measuring Expo web cold start with Playwright…');
    await ensurePlaywright();
    report.web = await withExpoWeb(async (url) => {
      const webOut = join(resultsDir, 'web.json');
      run('node', ['scripts/timing/web.mjs', '--url', url, '--out', webOut], {
        timeout: 3 * 60 * 1000,
      });
      return JSON.parse(readFileSync(webOut, 'utf8'));
    });
  }

  const latest = join(resultsDir, 'latest.json');
  writeFileSync(latest, `${JSON.stringify(report, null, 2)}\n`);
  printTable(report);
  console.log(`Wrote ${latest}`);
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
