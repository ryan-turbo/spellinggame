export function unitLabel(key) {
  const match = /^pu([123])u(\d+)$/.exec(key || '')
  return match ? `Power Up ${match[1]} / Unit ${match[2]}` : 'Mixed practice'
}

export function imageSource(word) {
  return word?.image ? '/' + word.image.replace(/^\//, '') : null
}

export function wordEvidence(stats, unitKey, word) {
  const legacy = stats.schemaVersion === 2 ? stats.legacyWordAttempts : stats.wordAttempts
  return stats.unitWordAttempts?.[unitKey]?.[word] || legacy?.[word]
}

export function wordStatus(stats, unitKey, word, marked = []) {
  const evidence = wordEvidence(stats, unitKey, word)
  if (marked.includes(word)) return 'marked'
  if (!evidence?.attempts) return 'new'
  if (evidence.attempts >= 3 && evidence.correct / evidence.attempts >= 0.8) return 'secure'
  return evidence.correct / evidence.attempts < 0.6 ? 'practice' : 'learning'
}

export function reviewQueue(vocab, stats) {
  const seen = new Set()
  return Object.entries(vocab).flatMap(([unitKey, unit]) => unit.words.flatMap(word => {
    const evidence = wordEvidence(stats, unitKey, word.word)
    if (!evidence?.attempts || evidence.correct / evidence.attempts >= 0.6 || seen.has(word.word)) return []
    seen.add(word.word)
    return [{ ...word, unitKey, accuracy: evidence.correct / evidence.attempts }]
  })).sort((a, b) => a.accuracy - b.accuracy)
}

export function spellingGroups(word) {
  return word.trim().split(/\s+/).filter(Boolean).map(letters => ({letters, ipa: ''}))
}
