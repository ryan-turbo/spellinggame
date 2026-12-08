import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyResult, localDateKey } from './results.js'

test('only an unaided first answer earns independent credit', () => {
  assert.equal(classifyResult({ correct: true }).correct, true)
  assert.equal(classifyResult({ correct: true, mistakes: 1 }).outcome, 'retried')
  assert.equal(classifyResult({ correct: true, mistakes: 1 }).correct, false)
  assert.equal(classifyResult({ correct: true, hintLevel: 2 }).outcome, 'hinted')
  assert.equal(classifyResult({ correct: false }).outcome, 'gaveUp')
})
test('calendar keys use local dates even near midnight', () => {
  assert.equal(localDateKey(new Date(2026, 11, 1, 0, 5)), '2026-12-01')
})
