import { Money } from "../money";
import { LineItem, PricingContext, PricingResult } from "../types";
import { PricingStrategy } from "./strategy";

export class TieredStrategy implements PricingStrategy {
  calculate(context: PricingContext): PricingResult {
    if (context.config.type !== "tiered") {
      throw new Error("TieredStrategy requires tiered pricing config");
    }

    // Aggregate period totals first, then apply bands. Tiering per event would
    // overcharge users who split the same usage across many small records.
    const totalQuantity = context.events.reduce((sum, event) => sum + event.quantity, 0);

    const lineItems: LineItem[] = [];
    let previousCap = 0;
    let remaining = totalQuantity;

    for (const tier of context.config.tiers) {
      if (remaining <= 0) {
        break;
      }

      // Band width is (previousCap, tierCap]; final tier has no upTo → Infinity.
      const tierCap = tier.upTo ?? Infinity;
      const tierCapacity = tierCap - previousCap;
      const unitsInThisTier = Math.min(remaining, tierCapacity);

      if (unitsInThisTier > 0) {
        lineItems.push({
          description:
            tier.upTo !== undefined
              ? `${context.displayName} tier up to ${tier.upTo}`
              : `${context.displayName} tier beyond ${previousCap}`,
          quantity: unitsInThisTier,
          unit: context.unit,
          amount: Money.charge(unitsInThisTier, tier.unitPriceCents),
        });
      }

      remaining -= unitsInThisTier;
      previousCap = tierCap;
    }

    const subtotal = lineItems.reduce(
      (sum, item) => sum.add(item.amount),
      Money.zero()
    );

    return { lineItems, subtotal };
  }
}
