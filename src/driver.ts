import { serviceConfigs } from "./config";
import { formatInvoice, InvoiceGenerator } from "./invoice";
import { PricingRegistry } from "./pricing/registry";
import { UsageEvent } from "./types";
import { InMemoryUsageStore } from "./usageStore";

const usageStore = new InMemoryUsageStore();
const pricingRegistry = new PricingRegistry(serviceConfigs);
const invoiceGenerator = new InvoiceGenerator(usageStore, pricingRegistry);

const userA = "user-alice";
const userB = "user-bob";

const periodStart = new Date("2026-07-01T00:00:00.000Z");
const periodEnd = new Date("2026-08-01T00:00:00.000Z");

// Deliberately not chronological — billing must filter by timestamp, not insert order.
const events: UsageEvent[] = [
  { userId: userA, resourceId: "vm-1", serviceType: "compute", quantity: 90, unit: "hour", timestamp: new Date("2026-07-10T10:00:00.000Z") },
  { userId: userA, resourceId: "bucket-1", serviceType: "storage", quantity: 1200, unit: "GB-hour", timestamp: new Date("2026-07-05T12:00:00.000Z") },
  { userId: userB, resourceId: "vm-9", serviceType: "compute", quantity: 50, unit: "hour", timestamp: new Date("2026-07-08T12:00:00.000Z") },
  { userId: userA, resourceId: "api-prod", serviceType: "api", quantity: 1_250_000, unit: "call", timestamp: new Date("2026-07-28T08:30:00.000Z") },
  { userId: userA, resourceId: "vm-2", serviceType: "compute", quantity: 70, unit: "hour", timestamp: new Date("2026-07-03T09:00:00.000Z") },
  { userId: userA, resourceId: "bucket-1", serviceType: "storage", quantity: 300, unit: "GB-hour", timestamp: new Date("2026-07-26T17:00:00.000Z") },
];

for (const event of events) {
  usageStore.record(event);
}

const invoice = invoiceGenerator.generate(userA, { start: periodStart, end: periodEnd });
console.log(formatInvoice(invoice));
