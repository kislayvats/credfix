import { ServiceConfig, ServicePricingConfig } from "../types";
import { FlatPerUnitStrategy } from "./flatPerUnit";
import { PricingStrategy } from "./strategy";
import { SubscriptionOverageStrategy } from "./subscriptionOverage";
import { TieredStrategy } from "./tiered";

/**
 * Map lookup instead of a switch/if-else chain: a new pricing model is just
 * a new entry here (+ its strategy class + config), with no changes elsewhere.
 */
const STRATEGIES_BY_TYPE: Record<string, PricingStrategy> = {
  flat: new FlatPerUnitStrategy(),
  tiered: new TieredStrategy(),
  subscription: new SubscriptionOverageStrategy(),
};

export class PricingRegistry {
  private readonly servicesByType: Map<string, ServiceConfig>;

  constructor(services: ServiceConfig[]) {
    this.servicesByType = new Map(services.map((service) => [service.serviceType, service]));
  }

  getServiceConfig(serviceType: string): ServiceConfig {
    const config = this.servicesByType.get(serviceType);
    if (!config) {
      // Fail loudly — silent fallback would bill incorrectly.
      throw new Error(`No pricing strategy registered for service type: ${serviceType}`);
    }
    return config;
  }

  getStrategy(config: ServicePricingConfig): PricingStrategy {
    const strategy = STRATEGIES_BY_TYPE[config.type];
    if (!strategy) {
      throw new Error(`No pricing strategy registered for pricing type: ${config.type}`);
    }
    return strategy;
  }

  /** Registration order from config — used for stable invoice section ordering. */
  orderedServiceTypes(): string[] {
    return [...this.servicesByType.keys()];
  }
}
