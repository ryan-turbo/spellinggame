import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getEmptyStats } from './stats.js'
import { MAX_BACKUP_BYTES, UNDO_KEY, createBackup, parseBackup, backupSummary, applyBackup, undoImport, canUndoImport } from './backup.js'

function memory(initial = {}) {
  const values = new Map(Object.entries(initial))
  return { values, getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) }
}
function fixture() {
  const stats = getEmptyStats()
  stats.totalAttempts = 10; stats.totalCorrect = 7
  stats.sessions = [{date:'2026-12-08',unit:'pu1u0',score:7,total:10,correct:7}]
  stats.unitWordAttempts.pu1u0 = {red:{attempts:1,correct:1,independent:1}}
  return createBackup(memory({pu2_stats:JSON.stringify(stats),pu2_progress:JSON.stringify({pu1u0:{bestScore:7,completed:true,masteredWords:['red']}})}),new Date('2026-12-08T01:00:00Z'))
}

test('export/import preserves statistics, unit evidence and manual marks', () => {
  const backup = fixture(), destination = memory()
  const parsed = parseBackup(JSON.stringify(backup))
  assert.deepEqual(backupSummary(parsed),{attempts:10,rounds:1,marked:1})
  applyBackup(parsed,destination)
  assert.deepEqual(JSON.parse(destination.getItem('pu2_stats')),backup.data.stats)
  assert.deepEqual(JSON.parse(destination.getItem('pu2_progress')),backup.data.progress)
  assert.equal(canUndoImport(destination),true)
})
test('empty records can be backed up and restored', () => {
  const backup=createBackup(memory()), destination=memory({pu2_stats:'{"totalAttempts":99}'})
  applyBackup(backup,destination)
  assert.equal(JSON.parse(destination.getItem('pu2_stats')).totalAttempts,0)
})
test('malformed, unrelated, oversized and future files are rejected', () => {
  const valid=fixture()
  for(const raw of ['{','{}',JSON.stringify({...valid,version:99}),JSON.stringify({...valid,data:{stats:{}}}), ' '.repeat(MAX_BACKUP_BYTES+1)]) assert.throws(()=>parseBackup(raw))
})
test('invalid counters and prototype fields cannot change current records', () => {
  const storage=memory({pu2_stats:'original-stats',pu2_progress:'original-progress'}), before=[...storage.values]
  const invalid=fixture(); invalid.data.stats.totalCorrect=100
  assert.throws(()=>applyBackup(invalid,storage))
  const malicious=JSON.stringify(fixture()).replace('"progress":{','"progress":{"__proto__":{"polluted":true},')
  assert.throws(()=>parseBackup(malicious))
  assert.equal({}.polluted,undefined)
  assert.deepEqual([...storage.values],before)
})
test('an interrupted storage write rolls back both records and the previous undo point', () => {
  const storage=memory({pu2_stats:'old-stats',pu2_progress:'old-progress',[UNDO_KEY]:'old-undo'}), before=[...storage.values]
  const write=storage.setItem;let failOnce=true
  storage.setItem=(key,value)=>{if(key==='pu2_progress'&&failOnce){failOnce=false;throw new Error('QuotaExceededError')}write(key,value)}
  assert.throws(()=>applyBackup(fixture(),storage),/previous records were kept/)
  assert.deepEqual([...storage.values].sort(),before.sort())
})
test('undo survives a refresh and restores the exact previous raw values only', () => {
  const storage=memory({pu2_stats:'{"totalAttempts":3}',other:'untouched'})
  applyBackup(fixture(),storage)
  const refreshed=memory(Object.fromEntries(storage.values))
  undoImport(refreshed)
  assert.equal(refreshed.getItem('pu2_stats'),'{"totalAttempts":3}')
  assert.equal(refreshed.getItem('pu2_progress'),null)
  assert.equal(refreshed.getItem('other'),'untouched')
  assert.equal(canUndoImport(refreshed),false)
  assert.throws(()=>undoImport(refreshed))
})
test('export reports corrupted current data without resetting it', () => {
  const storage=memory({pu2_stats:'broken'})
  assert.throws(()=>createBackup(storage),/could not be read/)
  assert.equal(storage.getItem('pu2_stats'),'broken')
})
test('legacy records retain their original format for normal app migration', () => {
  const stats={totalAttempts:1,totalCorrect:0,wordAttempts:{red:{attempts:1,correct:0}}}
  const backup=createBackup(memory({pu2_stats:JSON.stringify(stats)}))
  assert.deepEqual(parseBackup(JSON.stringify(backup)).data.stats,stats)
})

test('impossible calendar dates are rejected before replacement', () => {
  const backup=fixture();backup.data.stats.sessions[0].date='2026-02-31'
  assert.throws(()=>parseBackup(JSON.stringify(backup)),/invalid practice result/)
})
