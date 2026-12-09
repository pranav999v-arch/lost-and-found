export function dateTimeScore(lostDate: string, lostTime: string | null, foundDate: string, foundTime: string | null) {
  const lost = new Date(`${lostDate}${lostTime ? `T${lostTime}` : 'T12:00:00'}`);
  const found = new Date(`${foundDate}${foundTime ? `T${foundTime}` : 'T12:00:00'}`);
  const hours = Math.abs(found.getTime() - lost.getTime()) / 3600000;
  if (hours <= 24) return 1; if (hours <= 72) return 0.75; if (hours <= 168) return 0.45; return 0.15;
}

export function locationScore(a: string, b: string) {
  const left = a.toLowerCase().trim(); const right = b.toLowerCase().trim();
  if (!left || !right) return 0.1;
  if (left === right) return 1;
  const aWords = left.split(/\W+/); const bWords = right.split(/\W+/);
  return aWords.some(word => word.length > 3 && bWords.includes(word)) ? 0.65 : 0.2;
}
