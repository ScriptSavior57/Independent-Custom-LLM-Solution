/**
 * Unit tests - subscription state machine (payment/subscription logic).
 * Run: node --test tests/unit/subscriptionStateMachine.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateGracePeriodEnd,
  isInGracePeriod,
  canUseSubscription
} from '../../services/subscriptionStateMachine.js';

describe('subscriptionStateMachine (payment logic)', () => {
  describe('calculateGracePeriodEnd', () => {
    it('returns a date approximately 3 days from now', () => {
      const before = Date.now();
      const end = calculateGracePeriodEnd();
      const after = Date.now();
      const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
      assert.strictEqual(end instanceof Date, true);
      assert(end.getTime() >= before + threeDaysMs - 1000, 'should be at least ~3 days ahead');
      assert(end.getTime() <= after + threeDaysMs + 1000, 'should be at most ~3 days ahead');
    });
  });

  describe('isInGracePeriod', () => {
    it('returns false when subscription has no gracePeriodEnd', () => {
      assert.strictEqual(isInGracePeriod({}), false);
      assert.strictEqual(isInGracePeriod({ gracePeriodEnd: null }), false);
    });

    it('returns false when grace period has passed', () => {
      const past = new Date(Date.now() - 86400000);
      assert.strictEqual(isInGracePeriod({ gracePeriodEnd: past }), false);
    });

    it('returns true when grace period is in the future', () => {
      const future = new Date(Date.now() + 86400000);
      assert.strictEqual(isInGracePeriod({ gracePeriodEnd: future }), true);
    });
  });

  describe('canUseSubscription', () => {
    it('returns false when subscription is null or undefined', () => {
      assert.strictEqual(canUseSubscription(null), false);
      assert.strictEqual(canUseSubscription(undefined), false);
    });

    it('returns true when status is active', () => {
      assert.strictEqual(canUseSubscription({ status: 'active' }), true);
    });

    it('returns true when status is past_due and within grace period', () => {
      const future = new Date(Date.now() + 86400000);
      assert.strictEqual(
        canUseSubscription({ status: 'past_due', gracePeriodEnd: future }),
        true
      );
    });

    it('returns false when status is past_due but grace period ended', () => {
      const past = new Date(Date.now() - 86400000);
      assert.strictEqual(
        canUseSubscription({ status: 'past_due', gracePeriodEnd: past }),
        false
      );
    });

    it('returns false for cancelled, expired, unpaid, pending', () => {
      assert.strictEqual(canUseSubscription({ status: 'cancelled' }), false);
      assert.strictEqual(canUseSubscription({ status: 'expired' }), false);
      assert.strictEqual(canUseSubscription({ status: 'unpaid' }), false);
      assert.strictEqual(canUseSubscription({ status: 'pending' }), false);
    });
  });
});
