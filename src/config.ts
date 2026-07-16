import { ServiceConfig } from "./types";

/** Sample rates live here — strategies read config; they never hardcode prices. */
export const serviceConfigs: ServiceConfig[] = [
  {
    serviceType: "storage",
    displayName: "Object Storage",
    unit: "GB-hour",
    pricing: {
      type: "flat",
      unitPriceCents: 2, // $0.02 / GB-hour
    },
  },
  {
    serviceType: "compute",
    displayName: "Compute",
    unit: "hour",
    pricing: {
      type: "tiered",
      tiers: [
        { upTo: 100, unitPriceCents: 10 }, // first 100 @ $0.10
        { upTo: 1000, unitPriceCents: 8 }, // next 900 @ $0.08
        { unitPriceCents: 5 }, // beyond @ $0.05
      ],
    },
  },
  {
    serviceType: "api",
    displayName: "API Gateway",
    unit: "call",
    pricing: {
      type: "subscription",
      baseFeeCents: 5000, // $50 / month
      includedQuantity: 1_000_000,
      overageCentsNumerator: 1, // $0.001 / call = 1/10 cent
      overageCentsDenominator: 10,
    },
  },
];
