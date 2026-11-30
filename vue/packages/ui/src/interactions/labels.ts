/** Fills `{name}` style placeholders in a label template; unknown placeholders stay as written. */
export function formatLabel(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}
