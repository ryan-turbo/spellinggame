export const localDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export function classifyResult({ correct, mistakes = 0, hintLevel = 0 }) {
  const outcome = !correct ? 'gaveUp' : hintLevel > 0 ? 'hinted' : mistakes > 0 ? 'retried' : 'independent'
  return { correct: outcome === 'independent', outcome, mistakes, hintLevel }
}
