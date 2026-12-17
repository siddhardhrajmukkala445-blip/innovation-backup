import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateProsperityEstimate } from '../services/prosperityEstimator';

test('computes setup cost, recurring cost, revenue, margin, and break-even deterministically', () => {
  const result = calculateProsperityEstimate({
    ideaTitle: 'Millet Flour Unit',
    setupEquipmentCostInr: 40000,
    workingCapitalBufferInr: 10000,
    monthlyRawMaterialCostInr: 15000,
    monthlyLaborAndUtilityCostInr: 5000,
    monthlyPackagingAndTransportInr: 2000,
    estimatedMonthlyUnits: 400,
    estimatedSellingPricePerUnitInr: 80,
  });

  assert.equal(result.isEstimate, true);
  assert.equal(result.label, 'ESTIMATE ONLY');
  assert.equal(result.outputs.estimatedSetupCostInr, 50000);
  assert.equal(result.outputs.estimatedMonthlyRecurringCostInr, 22000);
  assert.equal(result.outputs.estimatedMonthlyRevenueInr, 32000);
  assert.equal(result.outputs.estimatedMonthlyNetMarginInr, 10000);
  assert.equal(result.outputs.estimatedBreakEvenMonths, 5);
  assert.equal(result.outputs.marginStatus, 'positive_estimate');
});

test('returns null break-even months and negative_estimate when recurring cost exceeds revenue', () => {
  const result = calculateProsperityEstimate({
    ideaTitle: 'Test Loss Scenario',
    setupEquipmentCostInr: 20000,
    workingCapitalBufferInr: 0,
    monthlyRawMaterialCostInr: 12000,
    monthlyLaborAndUtilityCostInr: 4000,
    monthlyPackagingAndTransportInr: 2000,
    estimatedMonthlyUnits: 100,
    estimatedSellingPricePerUnitInr: 120,
  });

  assert.equal(result.outputs.estimatedMonthlyRevenueInr, 12000);
  assert.equal(result.outputs.estimatedMonthlyRecurringCostInr, 18000);
  assert.equal(result.outputs.estimatedMonthlyNetMarginInr, -6000);
  assert.equal(result.outputs.estimatedBreakEvenMonths, null);
  assert.equal(result.outputs.marginStatus, 'negative_estimate');
  assert.ok(result.disclaimer.toLowerCase().includes('never guaranteed'));
});
