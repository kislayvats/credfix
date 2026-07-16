import { UsageEvent } from "./types";

/** Persistence is abstracted so an in-memory store can be swapped for a real one later. */
export interface UsageStore {
  record(event: UsageEvent): void;
  query(userId: string, start: Date, end: Date): UsageEvent[];
}

export class InMemoryUsageStore implements UsageStore {
  private readonly events: UsageEvent[] = [];

  record(event: UsageEvent): void {
    // Append-only; we never sort on write — queries filter by timestamp.
    this.events.push(event);
  }

  query(userId: string, start: Date, end: Date): UsageEvent[] {
    // [start, end): include events at start, exclude events at end.
    return this.events.filter(
      (event) =>
        event.userId === userId &&
        event.timestamp >= start &&
        event.timestamp < end
    );
  }
}
