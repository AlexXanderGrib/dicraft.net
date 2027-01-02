/** Russian plural: `plural(3, ['станция', 'станции', 'станций'])` → "3 станции". */
export function plural(n: number, forms: [string, string, string]): string {
  const tens = n % 100
  const ones = n % 10
  const form = tens >= 11 && tens <= 14 ? forms[2] : ones === 1 ? forms[0] : ones >= 2 && ones <= 4 ? forms[1] : forms[2]
  return `${n} ${form}`
}

/** Case- and ё-insensitive form of a name, for search. */
export const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').trim()
