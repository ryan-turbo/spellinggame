import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unitLabel, wordStatus, reviewQueue, imageSource, spellingGroups } from './learning.js'

test('textbook labels include book and unit, including the welcome unit', () => {
  assert.equal(unitLabel('pu1u0'), 'Power Up 1 / Unit 0')
  assert.equal(unitLabel('pu3u9'), 'Power Up 3 / Unit 9')
  assert.equal(unitLabel('review'), 'Mixed practice')
})
test('one correct answer is not evidence of mastery', () => {
  const stats = { wordAttempts: { red: { attempts: 1, correct: 1 } } }
  assert.equal(wordStatus(stats, 'pu1u0', 'red'), 'learning')
  stats.wordAttempts.red = { attempts: 3, correct: 3 }
  assert.equal(wordStatus(stats, 'pu1u0', 'red'), 'secure')
  assert.equal(wordStatus(stats, 'pu1u0', 'red', ['red']), 'marked')
  assert.equal(wordStatus(stats, 'pu1u0', 'blue'), 'new')
})
test('unit evidence takes priority; review contains known weak words once', () => {
  const vocab = { pu1u0: { words: [{word:'red'}, {word:'blue'}] }, pu2u1: {words:[{word:'red'}]} }
  const stats = {wordAttempts:{red:{attempts:3,correct:0}},unitWordAttempts:{pu1u0:{red:{attempts:3,correct:3}}}}
  const queue = reviewQueue(vocab, stats)
  assert.deepEqual(queue.map(w=>[w.word,w.unitKey]), [['red','pu2u1']])
  assert.equal(wordStatus(stats,'pu1u0','red'),'secure')
})
test('unverified pictures are explicitly absent, not guessed from a filename', () => {
  assert.equal(imageSource({word:'tree',image:null}),null)
  assert.equal(imageSource({word:'flower',image:'images/motorbike.png'}),'/images/motorbike.png')
})

test('spelling groups preserve letters without inventing phonetic syllables', () => {
  assert.deepEqual(spellingGroups('yellow'), [{letters:'yellow',ipa:''}])
  assert.deepEqual(spellingGroups('play the guitar').map(g=>g.letters), ['play','the','guitar'])
  assert.equal(spellingGroups('stomach-ache').map(g=>g.letters).join(''),'stomach-ache')
})

test('new evidence in one book does not mark another book as practised', () => {
  const stats={schemaVersion:2,legacyWordAttempts:{},wordAttempts:{red:{attempts:3,correct:3}},unitWordAttempts:{pu1u0:{red:{attempts:3,correct:3}}}}
  assert.equal(wordStatus(stats,'pu1u0','red'),'secure')
  assert.equal(wordStatus(stats,'pu2u1','red'),'new')
})
