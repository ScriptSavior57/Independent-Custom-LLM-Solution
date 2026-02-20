/**
 * Unit tests - token blacklist.
 * Run: node --test tests/unit/tokenBlacklist.test.js
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { addToBlacklist, isBlacklisted, removeFromBlacklist } from '../../middleware/tokenBlacklist.js';

describe('tokenBlacklist', () => {
  const fakeToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJhYmMifQ.x';

  beforeEach(() => {
    removeFromBlacklist(fakeToken);
  });

  it('isBlacklisted returns false for token not added', () => {
    assert.strictEqual(isBlacklisted(fakeToken), false);
  });

  it('addToBlacklist then isBlacklisted returns true', () => {
    addToBlacklist(fakeToken);
    assert.strictEqual(isBlacklisted(fakeToken), true);
  });

  it('removeFromBlacklist removes token', () => {
    addToBlacklist(fakeToken);
    removeFromBlacklist(fakeToken);
    assert.strictEqual(isBlacklisted(fakeToken), false);
  });
});
