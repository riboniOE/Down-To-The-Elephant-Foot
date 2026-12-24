/** The power armour: health, battery and absorbed radiation. */
export class Suit {
  health = 100;
  power = 100;
  /** Absorbed dose, 0 to 100. It lowers the health you can hold; 100 is fatal. */
  rads = 0;
  /** What a field coil still holds off, 0 to 100. It is used up before the health is, and nothing fills it again. */
  shield = 0;

  get maxHealth(): number { return Math.max(0, 100 - this.rads * 0.7); }
  get powered(): boolean { return this.power > 0; }
  get dead(): boolean { return this.health <= 0 || this.rads >= 100; }

  hurt(amount: number): void {
    if (this.powered) {
      this.power = Math.max(0, this.power - amount * 0.3);
      amount *= 0.6;
    }
    const held = Math.min(this.shield, amount);
    this.shield -= held;
    this.health = Math.max(0, this.health - (amount - held));
  }

  /** `dose` is the strength of the field per second, before shielding. */
  irradiate(dose: number, dt: number): void {
    this.rads = Math.min(100, this.rads + dose * (this.powered ? 0.45 : 1) * dt);
    this.health = Math.min(this.health, this.maxHealth);
  }

  heal(amount: number): void { this.health = Math.min(this.maxHealth, this.health + amount); }
  decontaminate(amount: number): void { this.rads = Math.max(0, this.rads - amount); }
  charge(amount: number): void { this.power = Math.min(100, this.power + amount); }
  drain(amount: number): void { this.power = Math.max(0, this.power - amount); }
}
