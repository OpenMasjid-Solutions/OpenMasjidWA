// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';

const read = (name) => readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');
const track = YAML.parse(read('.github/workflows/track-upstream.yml'));
const checks = YAML.parse(read('.github/workflows/checks.yml'));
const steps = track.jobs.sync.steps;

test('only the final step can see the catalog token', () => {
  const { steps: _, ...job } = track.jobs.sync;
  const holds = (part) => JSON.stringify(part).includes('CATALOG_DISPATCH_TOKEN');
  assert.equal(holds({ ...track, jobs: job }), false, 'not at workflow or job level');
  assert.deepEqual(steps.map(holds), steps.map((_step, i) => i === steps.length - 1));
});

test('packages are installed from the lockfile, without running their scripts', () => {
  for (const s of [...steps, ...checks.jobs.check.steps]) {
    for (const line of (s.run ?? '').split('\n').filter((l) => /\bnpm (ci|i|install|add)\b|\bnpx\b/.test(l))) {
      assert.equal(line.trim(), 'npm ci --ignore-scripts');
    }
  }
});

test('a refused catalog request fails the step', () => {
  assert.match(steps.at(-1).run, /curl --fail /);
});

test('every push and pull request runs the package check and the tests', () => {
  assert.ok('push' in checks.on && 'pull_request' in checks.on);
  const runs = checks.jobs.check.steps.map((s) => s.run);
  assert.ok(runs.includes('npm run check') && runs.includes('npm test'));
  assert.deepEqual(checks.permissions, { contents: 'read' });
});

test('the README names no gateway version, because the updater never edits it', () => {
  assert.doesNotMatch(read('README.md'), /openwa:\d|@sha256:|\bv0\.\d+\.\d+/);
});
