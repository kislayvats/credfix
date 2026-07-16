import { Money } from "./money";

export interface UsageEvent {
  userId: string;
  resourceId: string;
  serviceType: string;
  quantity: number;
  unit: string;
  /** Correctness for billing periods depends on this, not insertion order. */
  timestamp: Date;
}

/** Half-open interval [start, end): start inclusive, end exclusive. */
export interface BillingPeriod {
  start: Date;
  end: Date;
}

export interface FlatPricingConfig {
  type: "flat";
  unitPriceCents: number;
}

export interface TierDefinition {
  /** Inclusive upper bound for this band. Omit for the final open-ended tier. */
  upTo?: number;
  unitPriceCents: number;
}

export interface TieredPricingConfig {
  type: "tiered";
  /** Ordered ascending; each band covers (previous.upTo, current.upTo]. */
  tiers: TierDefinition[];
}

export interface SubscriptionPricingConfig {
  type: "subscription";
  baseFeeCents: number;
  includedQuantity: number;
  /** Fractional-cent rates via numerator/denominator (e.g. $0.001 = 1/10 cent). */
  overageCentsNumerator: number;
  overageCentsDenominator?: number;
}

/** Discriminated by `type` so the registry can look up strategies without switches. */
export type ServicePricingConfig =
  | FlatPricingConfig
  | TieredPricingConfig
  | SubscriptionPricingConfig;

export interface ServiceConfig {
  serviceType: string;
  displayName: string;
  unit: string;
  pricing: ServicePricingConfig;
}

export interface LineItem {
  description: string;
  quantity: number;
  unit: string;
  amount: Money;
}

export interface ServiceInvoiceSection {
  serviceType: string;
  displayName: string;
  lineItems: LineItem[];
  subtotal: Money;
}

export interface Invoice {
  userId: string;
  period: BillingPeriod;
  sections: ServiceInvoiceSection[];
  total: Money;
}

export interface PricingContext {
  serviceType: string;
  displayName: string;
  unit: string;
  period: BillingPeriod;
  events: UsageEvent[];
  config: ServicePricingConfig;
}

export interface PricingResult {
  lineItems: LineItem[];
  subtotal: Money;
}
