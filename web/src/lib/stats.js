import { localDateKey } from './results.js'

// ─── 进度存储 ───────────────────────────────────────
const STATS_KEY = 'pu2_stats'

export const loadStats = () => {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return getEmptyStats()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return getEmptyStats()
    const defaults = getEmptyStats()
    return { ...defaults, ...parsed,
      schemaVersion: 2,
      legacyWordAttempts: parsed.schemaVersion === 2 ? (parsed.legacyWordAttempts || {}) : JSON.parse(JSON.stringify(parsed.wordAttempts || {})),
      totalAttempts: Number(parsed.totalAttempts) || 0,
      totalCorrect: Number(parsed.totalCorrect) || 0,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      wordAttempts: parsed.wordAttempts && typeof parsed.wordAttempts === 'object' ? parsed.wordAttempts : {},
      unitBest: parsed.unitBest && typeof parsed.unitBest === 'object' ? parsed.unitBest : {},
      unitWordAttempts: parsed.unitWordAttempts && typeof parsed.unitWordAttempts === 'object' ? parsed.unitWordAttempts : {},
    }
  } catch { return getEmptyStats() }
}

export const saveStats = (stats) => localStorage.setItem(STATS_KEY, JSON.stringify(stats))

export const getEmptyStats = () => ({
  schemaVersion: 2, legacyWordAttempts: {},
  totalAttempts: 0, totalCorrect: 0,
  sessions: [], wordAttempts: {}, unitBest: {}, unitWordAttempts: {}, masteredWords: {}, firstVisit: null,
})

export const recordGameResult = ({ unitKey, score, total, wordResults, mode = 'challenge' }) => {
  const s = loadStats()
  const now = new Date()
  const dateStr = localDateKey(now)
  s.totalAttempts += total
  s.totalCorrect += score
  if (!s.firstVisit) s.firstVisit = dateStr
  s.sessions.push({ date: dateStr, time: now.toISOString(), unit: unitKey, score, total, correct: score, mode })
  if (s.sessions.length > 200) s.sessions = s.sessions.slice(-200)
  ;(wordResults || []).forEach(r => {
    if (!s.wordAttempts[r.word]) s.wordAttempts[r.word] = { attempts: 0, correct: 0 }
    s.wordAttempts[r.word].attempts++
    if (r.correct) s.wordAttempts[r.word].correct++
    const outcome = r.outcome || (r.correct ? 'independent' : 'gaveUp')
    s.wordAttempts[r.word][outcome] = (s.wordAttempts[r.word][outcome] || 0) + 1
    const key = r.unitKey || unitKey
    if (/^pu[123]u\d+$/.test(key)) {
      s.unitWordAttempts[key] ||= {}
      const attempts = s.unitWordAttempts[key][r.word] ||= { attempts: 0, correct: 0 }
      attempts.attempts++
      if (r.correct) attempts.correct++
      attempts[outcome] = (attempts[outcome] || 0) + 1
    }
  })
  const prev = s.unitBest[unitKey]
  if (mode !== 'review' && (!prev || score / total > prev.score / prev.total)) s.unitBest[unitKey] = { score, total, date: dateStr }
  saveStats(s)
}

