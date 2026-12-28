/** "1 transaction" / "2 transactions" — correct singular/plural for counts. */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
