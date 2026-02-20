/**
 * Unit tests - cost calculator (pure functions, no DB).
 * Run: node --test tests/unit/costCalculator.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getPlanPricing } from '../../services/costCalculator.js';

describe('getPlanPricing', () => {
  it('returns all three plans with correct structure', () => {
    const plans = getPlanPricing();
    assert.strictEqual(typeof plans, 'object');
    assert.strictEqual(plans.basic?.name, 'Básico');
    assert.strictEqual(plans.basic?.price, 29);
    assert.strictEqual(plans.premium?.name, 'Premium');
    assert.strictEqual(plans.premium?.price, 59);
    assert.strictEqual(plans.business?.name, 'Empresarial');
    assert.strictEqual(plans.business?.price, 99);
  });

  it('each plan has name, price, messages, currency', () => {
    const plans = getPlanPricing();
    for (const [key, plan] of Object.entries(plans)) {
      assert(plan.name, `${key} should have name`);
      assert(typeof plan.price === 'number', `${key} should have numeric price`);
      assert(plan.messages !== undefined, `${key} should have messages`);
      assert.strictEqual(plan.currency, 'USD');
    }
  });

  it('all plan prices are positive for payment processing', () => {
    const plans = getPlanPricing();
    for (const [key, plan] of Object.entries(plans)) {
      assert(plan.price > 0, `${key} price must be positive for billing`);
    }
  });
});
