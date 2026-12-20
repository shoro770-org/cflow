/** "1000" (hundredths of a percent) as "10"; "1234" as "12.34". Display only. */
export function percentText(hundredths: string): string {
  const value = BigInt(hundredths);
  const whole = value / 100n;
  const fraction = (value % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  return fraction === "" ? whole.toString() : `${whole}.${fraction}`;
}
