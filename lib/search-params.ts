/** Next passes a repeated query parameter (`?q=a&q=b`) as an array; keep the first. */
export function firstParam(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
