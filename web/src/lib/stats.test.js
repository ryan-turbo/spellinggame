import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadStats, recordGameResult } from './stats.js'
const values = new Map()
globalThis.localStorage = { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v) }

test('missing, malformed and older storage can be read', () => {
  for (const raw of ['null', '{', '{}', '{"sessions":null,"unitBest":null}']) {
    values.set('pu2_stats', raw)
    assert.deepEqual(loadStats().sessions, [])
    assert.deepEqual(loadStats().unitBest, {})
  }
})
test('one round records independent credit separately from assisted answers', () => {
  values.clear()
  recordGameResult({unitKey:'pu1u0',score:1,total:4,wordResults:[
    {word:'red',correct:true,outcome:'independent'},
    {word:'blue',correct:false,outcome:'retried'},
    {word:'green',correct:false,outcome:'hinted'},
    {word:'pink',correct:false,outcome:'gaveUp'},
  ]})
  const stats=loadStats()
  assert.equal(stats.sessions.length,1)
  assert.equal(stats.totalAttempts,4)
  assert.equal(stats.totalCorrect,1)
  assert.equal(stats.wordAttempts.blue.retried,1)
  assert.equal(stats.wordAttempts.green.hinted,1)
  assert.equal(stats.unitBest.pu1u0.score,1)
})

test('mixed reviews retain source units without replacing challenge records', () => {
  values.clear()
  recordGameResult({unitKey:'pu1u0',score:0,total:10,wordResults:[]})
  recordGameResult({unitKey:'review',score:1,total:1,mode:'review',wordResults:[{word:'red',unitKey:'pu1u0',correct:true,outcome:'independent'}]})
  const stats=loadStats()
  assert.equal(stats.unitBest.pu1u0.score,0)
  assert.equal(stats.unitBest.review,undefined)
  assert.equal(stats.unitWordAttempts.pu1u0.red.correct,1)
  assert.equal(stats.sessions.at(-1).mode,'review')
})

test('legacy evidence migrates once without folding in new attempts from other units', () => {
  values.clear()
  values.set('pu2_stats',JSON.stringify({totalAttempts:1,totalCorrect:0,wordAttempts:{red:{attempts:1,correct:0}}}))
  recordGameResult({unitKey:'pu2u1',score:1,total:1,wordResults:[{word:'red',correct:true}]})
  const stats=loadStats()
  assert.equal(stats.schemaVersion,2)
  assert.equal(stats.legacyWordAttempts.red.attempts,1)
  assert.equal(stats.wordAttempts.red.attempts,2)
  assert.equal(stats.unitWordAttempts.pu2u1.red.attempts,1)
})
