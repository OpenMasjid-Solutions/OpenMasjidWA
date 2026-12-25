// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import test from 'node:test';
import assert from 'node:assert/strict';
import { newestStable, nextDevVersion, shouldUpdate } from '../sync-upstream.mjs';

const A = `sha256:${'a'.repeat(64)}`;
const B = `sha256:${'b'.repeat(64)}`;
const pinned = `ghcr.io/rmyndharis/openwa:0.41.5@${A}`;

test('a newer upstream version is an update', () => {
  assert.equal(shouldUpdate(pinned, '0.41.6', B), true);
  assert.equal(shouldUpdate(pinned, '0.100.0', B), true, 'compared as numbers, not text');
});

test('the same version and digest is already current', () => {
  assert.equal(shouldUpdate(pinned, '0.41.5', A), false);
});

test('an older upstream version is refused, never installed', () => {
  assert.throws(() => shouldUpdate(pinned, '0.41.4', B), /refusing to downgrade/);
  assert.throws(() => shouldUpdate(pinned, '0.9.9', B), /refusing to downgrade/);
});

test('changed content under the pinned version is refused', () => {
  assert.throws(() => shouldUpdate(pinned, '0.41.5', B), /changed after release/);
});

test('a pin that cannot be read is refused rather than guessed at', () => {
  assert.throws(() => shouldUpdate('ghcr.io/rmyndharis/openwa:latest', '0.41.6', B), /refusing to guess/);
});

test('prerelease tags do not hide the newest stable release', () => {
  // The order git prints them in: the prerelease sorts first.
  assert.deepEqual(newestStable(['v0.3.0-dev.1', 'v0.2.0', 'v0.1.2', '']), [0, 2, 0]);
  assert.deepEqual(newestStable(['v0.9.0', 'v0.10.0']), [0, 10, 0]);
  assert.equal(newestStable(['v0.3.0-dev.1', 'vnext', '']), null);
});

test('the dev version counts up, and jumps ahead once stable catches it', () => {
  assert.equal(nextDevVersion('0.3.0-dev.37', [0, 2, 0]), '0.3.0-dev.38');
  assert.equal(nextDevVersion('0.3.0-dev.37', null), '0.3.0-dev.38');
  assert.equal(nextDevVersion('0.3.0-dev.37', [0, 3, 0]), '0.4.0-dev.1');
  assert.equal(nextDevVersion('0.3.0-dev.37', [1, 0, 0]), '1.1.0-dev.1');
  assert.throws(() => nextDevVersion('0.3.0', [0, 2, 0]), /refusing to guess/);
});
