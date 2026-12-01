/** A byte count as the size report prints it: kibibytes with two decimals. */
export const kb = (n: number) => `${(n / 1024).toFixed(2)} kB`;
