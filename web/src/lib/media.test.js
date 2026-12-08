import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findAudioFile } from './media.js'

test('audio names handle phrases and case while preferring exact matches', () => {
  const files = ['Friday.mp3', 'watch_tv.mp3', 'internet.mp3', 'swimming pool.mp3']
  assert.equal(findAudioFile('Friday', files), 'Friday.mp3')
  assert.equal(findAudioFile('watch TV', files), 'watch_tv.mp3')
  assert.equal(findAudioFile('Internet', files), 'internet.mp3')
  assert.equal(findAudioFile('swimming pool', files), 'swimming pool.mp3')
  assert.equal(findAudioFile('suitcase', files), undefined)
})

test('generated WAV pronunciation is supported while original MP3 is preferred', () => {
  assert.equal(findAudioFile('suitcase',['suitcase.wav']),'suitcase.wav')
  assert.equal(findAudioFile('suitcase',['suitcase.wav','suitcase.mp3']),'suitcase.mp3')
})
