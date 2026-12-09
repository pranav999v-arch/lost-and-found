import crypto from 'node:crypto';

export function hashAnswer(answer: string) {
  return crypto.createHash('sha256').update(answer.trim().toLowerCase()).digest('hex');
}

export function answerScore(answer: string, protectedAnswer: string) {
  const left = answer.trim().toLowerCase(); const right = protectedAnswer.trim().toLowerCase();
  if (!left || !right) return 0;
  if (left === right) return 1;
  const leftWords = new Set(left.split(/\W+/).filter(Boolean));
  let overlap = 0; right.split(/\W+/).forEach(word => { if (leftWords.has(word)) overlap++; });
  return right.length ? overlap / right.split(/\W+/).length : 0;
}

export function generateQuestions(item: { brand?: string; colour?: string; distinctive_characteristics?: string }) {
  return [
    item.brand ? `What brand is printed or labelled on the item?` : null,
    item.colour ? `What is the item's primary colour?` : null,
    item.distinctive_characteristics ? `Name one distinctive feature used in the original report.` : null,
  ].filter(Boolean) as string[];
}
