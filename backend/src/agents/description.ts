export function textSimilarity(a: string, b: string) {
  const normalize = (value: string) => new Set(value.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2));
  const left = normalize(a); const right = normalize(b);
  if (!left.size || !right.size) return 0;
  let overlap = 0; left.forEach(word => { if (right.has(word)) overlap++; });
  return overlap / Math.sqrt(left.size * right.size);
}
