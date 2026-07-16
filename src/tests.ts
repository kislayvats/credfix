import assert from "node:assert";
import { serviceConfigs } from "./config";
import { InvoiceGenerator } from "./invoice";
import { PricingRegistry } from "./pricing/registry";
import { Invoice, UsageEvent } from "./types";
import { InMemoryUsageStore } from "./usageStore";

function runTests(): void {
  testPeriodBoundaryInclusionExclusion();
  testTieredBoundarySplit();
  testSubscriptionOverageUnderAndOver();
  testOutOfOrderInsertionDoesNotAffectResult();
  console.log("All tests passed.");
}

function testPeriodBoundaryInclusionExclusion(): void {
  const store = new InMemoryUsageStore();
  const generator = new InvoiceGenerator(store, new PricingRegistry(serviceConfigs));

  const start = new Date("2026-07-01T00:00:00.000Z");
  const end = new Date("2026-08-01T00:00:00.000Z");
  const userId = "boundary-user";

  // Event at start → included; event at end → excluded ([start, end)).
  store.record({
    userId,
    resourceId: "s1",
    serviceType: "storage",
    quantity: 100,
    unit: "GB-hour",
    timestamp: new Date(start),
  });
  store.record({
    userId,
    resourceId: "s2",
    serviceType: "storage",
    quantity: 500,
    unit: "GB-hour",
    timestamp: new Date(end),
  });

  const invoice = generator.generate(userId, { start, end });
  const storageSection = invoice.sections.find((section) => section.serviceType === "storage");
  assert.ok(storageSection);
  assert.equal(storageSection.lineItems.length, 1);
  assert.equal(storageSection.lineItems[0].quantity, 100);
}

function testTieredBoundarySplit(): void {
  const store = new InMemoryUsageStore();
  const generator = new InvoiceGenerator(store, new PricingRegistry(serviceConfigs));
  const userId = "tier-user";
  const start = new Date("2026-07-01T00:00:00.000Z");
  const end = new Date("2026-08-01T00:00:00.000Z");

  store.record({
    userId,
    resourceId: "c1",
    serviceType: "compute",
    quantity: 100,
    unit: "hour",
    timestamp: new Date("2026-07-02T00:00:00.000Z"),
  });
  store.record({
    userId,
    resourceId: "c2",
    serviceType: "compute",
    quantity: 50,
    unit: "hour",
    timestamp: new Date("2026-07-20T00:00:00.000Z"),
  });

  // 150 hours total: 100 @ $0.10 + 50 @ $0.08 (aggregated across events).
  const invoice = generator.generate(userId, { start, end });
  const compute = invoice.sections.find((section) => section.serviceType === "compute");
  assert.ok(compute);
  assert.equal(compute.lineItems.length, 2);
  assert.equal(compute.lineItems[0].quantity, 100);
  assert.equal(compute.lineItems[0].amount.toCents(), 1000);
  assert.equal(compute.lineItems[1].quantity, 50);
  assert.equal(compute.lineItems[1].amount.toCents(), 400);
}

function testSubscriptionOverageUnderAndOver(): void {
  const start = new Date("2026-07-01T00:00:00.000Z");
  const end = new Date("2026-08-01T00:00:00.000Z");

  // Under included quota → base fee only.
  {
    const store = new InMemoryUsageStore();
    const generator = new InvoiceGenerator(store, new PricingRegistry(serviceConfigs));
    const userId = "sub-under";
    store.record({
      userId,
      resourceId: "api-under",
      serviceType: "api",
      quantity: 999_999,
      unit: "call",
      timestamp: new Date("2026-07-10T10:00:00.000Z"),
    });
    const invoice = generator.generate(userId, { start, end });
    const api = invoice.sections.find((section) => section.serviceType === "api");
    assert.ok(api);
    assert.equal(api.lineItems.length, 1);
    assert.equal(api.subtotal.toCents(), 5000);
  }

  // Over quota → base + overage for the excess 250k calls.
  {
    const store = new InMemoryUsageStore();
    const generator = new InvoiceGenerator(store, new PricingRegistry(serviceConfigs));
    const userId = "sub-over";
    store.record({
      userId,
      resourceId: "api-over",
      serviceType: "api",
      quantity: 1_250_000,
      unit: "call",
      timestamp: new Date("2026-07-10T10:00:00.000Z"),
    });
    const invoice = generator.generate(userId, { start, end });
    const api = invoice.sections.find((section) => section.serviceType === "api");
    assert.ok(api);
    assert.equal(api.lineItems.length, 2);
    assert.equal(api.lineItems[1].quantity, 250_000);
    assert.equal(api.lineItems[1].amount.toCents(), 25000);
    assert.equal(api.subtotal.toCents(), 30000);
  }
}

function testOutOfOrderInsertionDoesNotAffectResult(): void {
  const start = new Date("2026-07-01T00:00:00.000Z");
  const end = new Date("2026-08-01T00:00:00.000Z");
  const userId = "out-of-order-user";

  // Same logical events: three in-period + one outside. Order of recording must not matter.
  const inPeriod: UsageEvent[] = [
    {
      userId,
      resourceId: "c1",
      serviceType: "compute",
      quantity: 40,
      unit: "hour",
      timestamp: new Date("2026-07-05T00:00:00.000Z"),
    },
    {
      userId,
      resourceId: "c2",
      serviceType: "compute",
      quantity: 50,
      unit: "hour",
      timestamp: new Date("2026-07-15T00:00:00.000Z"),
    },
    {
      userId,
      resourceId: "c3",
      serviceType: "compute",
      quantity: 60,
      unit: "hour",
      timestamp: new Date("2026-07-25T00:00:00.000Z"),
    },
  ];
  const outsidePeriod: UsageEvent = {
    userId,
    resourceId: "c-outside",
    serviceType: "compute",
    quantity: 999,
    unit: "hour",
    timestamp: new Date("2026-08-15T00:00:00.000Z"),
  };

  const chronological = [...inPeriod, outsidePeriod];
  const reversed = [outsidePeriod, ...[...inPeriod].reverse()];

  const chronoInvoice = generateForEvents(chronological, userId, start, end);
  const reversedInvoice = generateForEvents(reversed, userId, start, end);

  assertInvoicesEqual(chronoInvoice, reversedInvoice);

  // Outside-period usage must be excluded regardless of insert position.
  const compute = chronoInvoice.sections.find((section) => section.serviceType === "compute");
  assert.ok(compute);
  const billedQuantity = compute.lineItems.reduce((sum, item) => sum + item.quantity, 0);
  assert.equal(billedQuantity, 150);
  assert.notEqual(billedQuantity, 150 + 999);
}

function generateForEvents(
  events: UsageEvent[],
  userId: string,
  start: Date,
  end: Date
): Invoice {
  const store = new InMemoryUsageStore();
  const generator = new InvoiceGenerator(store, new PricingRegistry(serviceConfigs));
  for (const event of events) {
    store.record(event);
  }
  return generator.generate(userId, { start, end });
}

function assertInvoicesEqual(a: Invoice, b: Invoice): void {
  assert.equal(a.sections.length, b.sections.length);
  assert.equal(a.total.toCents(), b.total.toCents());

  for (let i = 0; i < a.sections.length; i++) {
    const sectionA = a.sections[i];
    const sectionB = b.sections[i];
    assert.equal(sectionA.serviceType, sectionB.serviceType);
    assert.equal(sectionA.subtotal.toCents(), sectionB.subtotal.toCents());
    assert.equal(sectionA.lineItems.length, sectionB.lineItems.length);

    for (let j = 0; j < sectionA.lineItems.length; j++) {
      const itemA = sectionA.lineItems[j];
      const itemB = sectionB.lineItems[j];
      assert.equal(itemA.description, itemB.description);
      assert.equal(itemA.quantity, itemB.quantity);
      assert.equal(itemA.unit, itemB.unit);
      assert.equal(itemA.amount.toCents(), itemB.amount.toCents());
    }
  }
}

runTests();
