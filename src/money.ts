/**
 * Integer cents only — binary floats like 0.1 + 0.2 are unsafe for money.
 * Private constructor forces creation through factory methods.
 */
export class Money {
  private constructor(private readonly cents: number) {}

  static zero(): Money {
    return new Money(0);
  }

  static fromCents(cents: number): Money {
    if (!Number.isInteger(cents)) {
      throw new Error(`Money must be created from integer cents, got: ${cents}`);
    }
    return new Money(cents);
  }

  /**
   * quantity × (numerator / denominator) cents, rounded half-up to a whole cent.
   * Denominator lets us express sub-cent rates without floats (e.g. $0.001 = 1/10).
   */
  static charge(
    quantity: number,
    centsNumerator: number,
    centsDenominator = 1
  ): Money {
    const rawCents = (quantity * centsNumerator) / centsDenominator;
    return Money.fromCents(Math.round(rawCents));
  }

  add(other: Money): Money {
    return Money.fromCents(this.cents + other.cents);
  }

  toCents(): number {
    return this.cents;
  }

  format(): string {
    const sign = this.cents < 0 ? "-" : "";
    const abs = Math.abs(this.cents);
    const dollars = Math.floor(abs / 100);
    const cents = abs % 100;
    return `${sign}$${dollars}.${cents.toString().padStart(2, "0")}`;
  }
}
