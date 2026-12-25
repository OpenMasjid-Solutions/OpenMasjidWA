// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkPackage } from '../check-package.mjs';

const read = (name) => readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');
const compose = read('docker-compose.yml');
const manifest = read('manifest.yaml');

/** Break one thing in the real files, and expect exactly the one complaint about it. */
function broken(text, from, to, complaint) {
  assert.ok(text.includes(from), `the real file no longer contains ${from}`);
  const changed = text.replace(from, () => to);
  const { problems } = text === compose ? checkPackage(changed, manifest) : checkPackage(compose, changed);
  assert.equal(problems.length, 1, problems.join('\n'));
  assert.match(problems[0], complaint);
}

test('the package as committed is consistent', () => {
  assert.deepEqual(checkPackage(compose, manifest).problems, []);
});

test('the well-known dev key can never be allowed', () => {
  broken(compose, 'ALLOW_DEV_API_KEY=false', 'ALLOW_DEV_API_KEY=true', /dev-admin-key/);
  broken(compose, '- ALLOW_DEV_API_KEY=false', '- UNRELATED=1', /dev-admin-key/);
});

test('the gateway key must come from the install setting', () => {
  broken(compose, 'API_MASTER_KEY=${OPENWA_API_KEY}', 'OTHER_KEY=${OPENWA_API_KEY}', /key from the install setting/);
});

test('privacy ids must be resolved to phone numbers', () => {
  broken(compose, 'RESOLVE_LID_TO_PHONE=true', 'RESOLVE_LID_TO_PHONE=false', /privacy id/);
});

test('rate limits that would cut a large send short are refused', () => {
  broken(compose, 'RATE_LIMIT_LONG_LIMIT=18000', 'RATE_LIMIT_LONG_LIMIT=600', /RATE_LIMIT_LONG_LIMIT must be at least 12000/);
  broken(compose, 'RATE_LIMIT_MEDIUM_LIMIT=300', 'RATE_LIMIT_MEDIUM_LIMIT=60', /RATE_LIMIT_MEDIUM_LIMIT must be at least 200/);
  broken(compose, '- RATE_LIMIT_LONG_LIMIT=18000', '- UNRELATED=1', /RATE_LIMIT_LONG_LIMIT/);
});

test('the image must be pinned by digest', () => {
  broken(compose, /image: (\S+)@sha256:\S+/.exec(compose)[0], 'image: ghcr.io/rmyndharis/openwa:0.41.5', /tag AND digest/);
});

test('the gateway is never offered to the internet, and ships no default key', () => {
  broken(manifest, 'id: openwa', 'id: openwa\ntunnel: true', /must not set "tunnel"/);
  broken(manifest, 'key: OPENWA_API_KEY', 'key: OPENWA_API_KEY\n    default: masjid', /must NOT ship a default/);
});
