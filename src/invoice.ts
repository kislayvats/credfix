import { Money } from "./money";
import { PricingRegistry } from "./pricing/registry";
import { BillingPeriod, Invoice } from "./types";
import { UsageStore } from "./usageStore";

/**
 * Orchestrates invoice assembly only: fetch usage, pick a strategy, assemble
 * line items. It never contains model-specific pricing math.
 */
export class InvoiceGenerator {
  constructor(
    private readonly usageStore: UsageStore,
    private readonly registry: PricingRegistry
  ) {}

  generate(userId: string, period: BillingPeriod): Invoice {
    const events = this.usageStore.query(userId, period.start, period.end);
    const eventsByService = groupBy(events, (event) => event.serviceType);

    const sections = [...eventsByService.entries()].map(([serviceType, serviceEvents]) => {
      const serviceConfig = this.registry.getServiceConfig(serviceType);
      const strategy = this.registry.getStrategy(serviceConfig.pricing);

      // Delegate all rate math to the strategy resolved from config.type.
      const result = strategy.calculate({
        serviceType,
        displayName: serviceConfig.displayName,
        unit: serviceConfig.unit,
        period,
        events: serviceEvents,
        config: serviceConfig.pricing,
      });

      return {
        serviceType,
        displayName: serviceConfig.displayName,
        lineItems: result.lineItems,
        subtotal: result.subtotal,
      };
    });

    // Stable order: follow serviceConfigs registration order, not insertion/query order.
    const configOrder = this.registry.orderedServiceTypes();
    sections.sort((a, b) => {
      const ai = configOrder.indexOf(a.serviceType);
      const bi = configOrder.indexOf(b.serviceType);
      if (ai === -1 && bi === -1) {
        return a.serviceType.localeCompare(b.serviceType);
      }
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });

    const total = sections.reduce((sum, section) => sum.add(section.subtotal), Money.zero());
    return { userId, period, sections, total };
  }
}

function groupBy<T>(items: T[], keyFn: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    const current = map.get(key) ?? [];
    current.push(item);
    map.set(key, current);
  }
  return map;
}

export function formatInvoice(invoice: Invoice): string {
  const lines: string[] = [];
  lines.push("=".repeat(64));
  lines.push(`INVOICE for user ${invoice.userId}`);
  lines.push(
    `Period: ${invoice.period.start.toISOString()} to ${invoice.period.end.toISOString()} [start,end)`
  );
  lines.push("=".repeat(64));

  for (const section of invoice.sections) {
    lines.push("");
    lines.push(`${section.displayName} (${section.serviceType})`);
    for (const item of section.lineItems) {
      lines.push(
        `  - ${item.description}: ${item.quantity} ${item.unit} -> ${item.amount.format()}`
      );
    }
    lines.push(`  Subtotal: ${section.subtotal.format()}`);
  }

  lines.push("");
  lines.push("-".repeat(64));
  lines.push(`TOTAL: ${invoice.total.format()}`);
  lines.push("-".repeat(64));
  return lines.join("\n");
}
