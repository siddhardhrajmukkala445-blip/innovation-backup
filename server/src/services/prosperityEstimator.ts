import type { ProsperityEstimateResult } from '../types';
import type { ProsperityEstimateInput } from '../validators/moduleValidators';

export const DEFAULT_WORKING_CAPITAL_BUFFER_PERCENT = 15;

/**
 * Deterministic financial estimator for GramUdyam micro-enterprises.
 * All arithmetic is computed strictly in TypeScript from user-supplied inputs — never via AI.
 */
export function calculateProsperityEstimate(
  input: Pick<
    ProsperityEstimateInput,
    | 'ideaTitle'
    | 'setupEquipmentCostInr'
    | 'workingCapitalBufferInr'
    | 'monthlyRawMaterialCostInr'
    | 'monthlyLaborAndUtilityCostInr'
    | 'monthlyPackagingAndTransportInr'
    | 'estimatedMonthlyUnits'
    | 'estimatedSellingPricePerUnitInr'
  >
): ProsperityEstimateResult {
  const estimatedSetupCostInr = Math.round(
    input.setupEquipmentCostInr + input.workingCapitalBufferInr
  );
  const estimatedMonthlyRecurringCostInr = Math.round(
    input.monthlyRawMaterialCostInr +
      input.monthlyLaborAndUtilityCostInr +
      input.monthlyPackagingAndTransportInr
  );
  const estimatedMonthlyRevenueInr = Math.round(
    input.estimatedMonthlyUnits * input.estimatedSellingPricePerUnitInr
  );
  const estimatedMonthlyNetMarginInr = Math.round(
    estimatedMonthlyRevenueInr - estimatedMonthlyRecurringCostInr
  );

  const estimatedBreakEvenMonths =
    estimatedMonthlyNetMarginInr > 0
      ? Math.ceil(estimatedSetupCostInr / estimatedMonthlyNetMarginInr)
      : null;

  const workingCapitalPercentOfSetup =
    input.setupEquipmentCostInr > 0
      ? Math.round((input.workingCapitalBufferInr / input.setupEquipmentCostInr) * 1000) / 10
      : 0;

  let marginStatus: ProsperityEstimateResult['outputs']['marginStatus'] = 'break_even_estimate';
  if (estimatedMonthlyNetMarginInr > 0) {
    marginStatus = 'positive_estimate';
  } else if (estimatedMonthlyNetMarginInr < 0) {
    marginStatus = 'negative_estimate';
  }

  return {
    ideaTitle: input.ideaTitle,
    isEstimate: true,
    label: 'ESTIMATE ONLY',
    inputs: {
      setupEquipmentCostInr: input.setupEquipmentCostInr,
      workingCapitalBufferInr: input.workingCapitalBufferInr,
      monthlyRawMaterialCostInr: input.monthlyRawMaterialCostInr,
      monthlyLaborAndUtilityCostInr: input.monthlyLaborAndUtilityCostInr,
      monthlyPackagingAndTransportInr: input.monthlyPackagingAndTransportInr,
      estimatedMonthlyUnits: input.estimatedMonthlyUnits,
      estimatedSellingPricePerUnitInr: input.estimatedSellingPricePerUnitInr,
    },
    outputs: {
      estimatedSetupCostInr,
      estimatedMonthlyRecurringCostInr,
      estimatedMonthlyRevenueInr,
      estimatedMonthlyNetMarginInr,
      estimatedBreakEvenMonths,
      marginStatus,
      workingCapitalPercentOfSetup,
    },
    calculationNotes: [
      `Estimated Setup Cost = Equipment (₹${input.setupEquipmentCostInr}) + Working Capital Buffer (₹${input.workingCapitalBufferInr}, ${workingCapitalPercentOfSetup}% of equipment) = ₹${estimatedSetupCostInr}.`,
      `Estimated Monthly Recurring Cost = Raw Material (₹${input.monthlyRawMaterialCostInr}) + Labor/Utilities (₹${input.monthlyLaborAndUtilityCostInr}) + Packaging/Transport (₹${input.monthlyPackagingAndTransportInr}) = ₹${estimatedMonthlyRecurringCostInr}.`,
      `Estimated Monthly Revenue = ${input.estimatedMonthlyUnits} units × ₹${input.estimatedSellingPricePerUnitInr}/unit = ₹${estimatedMonthlyRevenueInr}.`,
      `Estimated Monthly Margin = Revenue (₹${estimatedMonthlyRevenueInr}) − Recurring Cost (₹${estimatedMonthlyRecurringCostInr}) = ₹${estimatedMonthlyNetMarginInr}.`,
    ],
    assumptions: [
      `Preset working capital buffer uses ${DEFAULT_WORKING_CAPITAL_BUFFER_PERCENT}% of equipment cost by default (currently ₹${input.workingCapitalBufferInr}, or ${workingCapitalPercentOfSetup}% of equipment) and is user-editable.`,
      'Assumes 100% sale of entered Estimated Monthly Sales Units at the entered unit price; unsold inventory, spoilage, and loan interest are not deducted.',
      'Simple payback excludes seasonal shutdowns or equipment maintenance.',
    ],
    disclaimer:
      'ESTIMATE ONLY — Profitability and employment are never guaranteed. Actual outcomes depend on local demand, input price fluctuations, quality standards, and working capital management.',
    calculatedAt: new Date().toISOString(),
  };
}
