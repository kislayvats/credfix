import { Money } from "../money";
import { LineItem, PricingContext, PricingResult } from "../types";
import { PricingStrategy } from "./strategy";

export class SubscriptionOverageStrategy implements PricingStrategy {
  calculate(context: PricingContext): PricingResult {
    if (context.config.type !== "subscription") {
      throw new Error(
        "SubscriptionOverageStrategy requires subscription pricing config"
      );
    }

    const {
      baseFeeCents,
      includedQuantity,
      overageCentsNumerator,
      overageCentsDenominator = 1,
    } = context.config;

    // Same aggregation rule as tiered: price off period total, not per event.
    const totalQuantity = context.events.reduce((sum, event) => sum + event.quantity, 0);
    const overageQuantity = Math.max(0, totalQuantity - includedQuantity);

    // Base fee always applies for the billing period, even with zero usage.
    const lineItems: LineItem[] = [
      {
        description: `${context.displayName} monthly subscription`,
        quantity: 1,
        unit: "month",
        amount: Money.fromCents(baseFeeCents),
      },
    ];

    if (overageQuantity > 0) {
      lineItems.push({
        description: `${context.displayName} overage`,
        quantity: overageQuantity,
        unit: context.unit,
        amount: Money.charge(
          overageQuantity,
          overageCentsNumerator,
          overageCentsDenominator
        ),
      });
    }

    const subtotal = lineItems.reduce(
      (sum, item) => sum.add(item.amount),
      Money.zero()
    );

    return { lineItems, subtotal };
  }
}
