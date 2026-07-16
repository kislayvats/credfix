import { Money } from "../money";
import { PricingContext, PricingResult } from "../types";
import { PricingStrategy } from "./strategy";

export class FlatPerUnitStrategy implements PricingStrategy {
  calculate(context: PricingContext): PricingResult {
    if (context.config.type !== "flat") {
      throw new Error("FlatPerUnitStrategy requires flat pricing config");
    }
    const config = context.config;

    const lineItems = context.events.map((event) => ({
      description: `${context.displayName} - ${event.resourceId}`,
      quantity: event.quantity,
      unit: event.unit,
      amount: Money.charge(event.quantity, config.unitPriceCents),
    }));

    const subtotal = lineItems.reduce(
      (sum, item) => sum.add(item.amount),
      Money.zero()
    );

    return { lineItems, subtotal };
  }
}
