import { PricingContext, PricingResult } from "../types";

/**
 * Common contract for all pricing models. InvoiceGenerator only knows this
 * interface — adding a new model never requires changing invoice assembly.
 */
export interface PricingStrategy {
  calculate(context: PricingContext): PricingResult;
}
