import { getEmptyStats } from './stats.js'

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024
export const UNDO_KEY = 'pu_backup_undo'
const STATS = 'pu2_stats', PROGRESS = 'pu2_progress'
const FORMAT = 'power-up-vocabulary-backup'
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const fail = message => { throw new Error(message) }
const validDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
const count = value => Number.isSafeInteger(value) && value >= 0 && value <= 1e9

function inspect(value, depth = 0, budget = { nodes: 0 }) {
  if (depth > 12 || ++budget.nodes > 100000) fail('The backup is too complex.')
  if (typeof value === 'string' && value.length > 10000) fail('The backup contains an invalid text field.')
  if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) fail('The backup contains an invalid field.')
    inspect(child, depth + 1, budget)
  }
}
function counters(value) {
  if (!plain(value) || !count(value.attempts) || !count(value.correct) || value.correct > value.attempts) fail('The backup contains invalid word results.')
  for (const key of ['independent', 'retried', 'hinted', 'gaveUp']) if (value[key] !== undefined && !count(value[key])) fail('The backup contains invalid word results.')
}
function map(value, validate) {
  if (!plain(value) || Object.keys(value).length > 10000) fail('The backup contains an invalid record list.')
  for (const [key, item] of Object.entries(value)) {
    if (!key || key.length > 150) fail('The backup contains an invalid record name.')
    validate(item, key)
  }
}
function validateData(data) {
  if (!plain(data) || !plain(data.stats) || !plain(data.progress)) fail('This file does not contain learning records.')
  inspect(data)
  const s = data.stats
  if (s.schemaVersion !== undefined && ![1, 2].includes(s.schemaVersion)) fail('This backup needs a newer version of the app.')
  if (!count(s.totalAttempts ?? 0) || !count(s.totalCorrect ?? 0) || (s.totalCorrect ?? 0) > (s.totalAttempts ?? 0)) fail('The backup contains invalid totals.')
  for (const key of ['wordAttempts', 'legacyWordAttempts']) if (s[key] !== undefined) map(s[key], counters)
  if (s.unitWordAttempts !== undefined) map(s.unitWordAttempts, values => map(values, counters))
  if (s.sessions !== undefined) {
    if (!Array.isArray(s.sessions) || s.sessions.length > 10000) fail('The backup contains an invalid practice history.')
    for (const session of s.sessions) {
      if (!plain(session) || !count(session.total) || !count(session.score) || !count(session.correct) || session.score > session.total || session.correct > session.total || !validDay(session.date)) fail('The backup contains an invalid practice result.')
    }
  }
  if (s.unitBest !== undefined) map(s.unitBest, best => {
    if (!plain(best) || !count(best.score) || !count(best.total) || best.score > best.total) fail('The backup contains an invalid best score.')
  })
  if (s.masteredWords !== undefined) map(s.masteredWords, words => {
    if (!Array.isArray(words) || !words.every(w => typeof w === 'string' && w.length > 0 && w.length <= 150)) fail('The backup contains invalid learned words.')
  })
  map(data.progress, progress => {
    if (!plain(progress)) fail('The backup contains invalid unit progress.')
    if (progress.bestScore !== undefined && progress.bestScore !== null && !count(progress.bestScore)) fail('The backup contains an invalid best score.')
    if (progress.completed !== undefined && typeof progress.completed !== 'boolean') fail('The backup contains invalid unit progress.')
    if (progress.masteredWords !== undefined && (!Array.isArray(progress.masteredWords) || !progress.masteredWords.every(w => typeof w === 'string' && w.length > 0 && w.length <= 150))) fail('The backup contains invalid learned words.')
  })
  return data
}

export function createBackup(storage = localStorage, now = new Date()) {
  const read = (key, fallback) => {
    try { const raw = storage.getItem(key); return raw === null ? fallback : JSON.parse(raw) }
    catch { fail('Current records could not be read. They have not been changed.') }
  }
  const backup = { format: FORMAT, version: 1, exportedAt: now.toISOString(), data: validateData({ stats: read(STATS, getEmptyStats()), progress: read(PROGRESS, {}) }) }
  if (new TextEncoder().encode(JSON.stringify(backup)).length > MAX_BACKUP_BYTES) fail('These records exceed the 2 MB backup limit. They have not been changed.')
  return backup
}

export function parseBackup(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) fail('Choose a backup smaller than 2 MB.')
  let value
  try { value = JSON.parse(text) } catch { fail('This file is not valid JSON.') }
  if (!plain(value) || value.format !== FORMAT) fail('Choose a Power Up learning backup exported by this app.')
  if (value.version !== 1) fail('This backup version is not supported.')
  if (typeof value.exportedAt !== 'string' || Number.isNaN(Date.parse(value.exportedAt))) fail('The backup date is invalid.')
  validateData(value.data)
  return value
}

export function backupSummary(backup) {
  return {
    attempts: backup.data.stats.totalAttempts || 0,
    rounds: backup.data.stats.sessions?.length || 0,
    marked: Object.values(backup.data.progress).reduce((sum, unit) => sum + new Set(unit.masteredWords || []).size, 0),
  }
}

function transaction(storage, values) {
  const before = Object.fromEntries(Object.keys(values).map(key => [key, storage.getItem(key)]))
  try { for (const [key, value] of Object.entries(values)) value === null ? storage.removeItem(key) : storage.setItem(key, value) }
  catch {
    // Free partial writes first so the previous records fit again if quota was exceeded.
    for (const key of Object.keys(before)) storage.removeItem(key)
    for (const [key, value] of Object.entries(before)) if (value !== null) storage.setItem(key, value)
    fail('The records could not be saved. Your previous records were kept.')
  }
}

export function applyBackup(backup, storage = localStorage) {
  const checked = parseBackup(JSON.stringify(backup))
  const undo = JSON.stringify({ version: 1, stats: storage.getItem(STATS), progress: storage.getItem(PROGRESS) })
  transaction(storage, { [UNDO_KEY]: undo, [STATS]: JSON.stringify(checked.data.stats), [PROGRESS]: JSON.stringify(checked.data.progress) })
}

function checkpoint(storage) {
  try {
    const value = JSON.parse(storage.getItem(UNDO_KEY))
    return value?.version === 1 && [value.stats, value.progress].every(v => v === null || typeof v === 'string') ? value : null
  } catch { return null }
}
export function canUndoImport(storage = localStorage) { return checkpoint(storage) !== null }
export function undoImport(storage = localStorage) {
  const previous = checkpoint(storage)
  if (!previous) fail('There is no import to undo.')
  transaction(storage, { [STATS]: previous.stats, [PROGRESS]: previous.progress, [UNDO_KEY]: null })
}
