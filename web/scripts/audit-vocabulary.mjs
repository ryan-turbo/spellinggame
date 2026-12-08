import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PU1_VOCAB } from '../src/data/pu1_vocab.js'
import { PU2_VOCAB } from '../src/data/pu2_vocab.js'
import { PU3_VOCAB } from '../src/data/pu3_vocab.js'
import { findAudioFile } from '../src/lib/media.js'
import { readdirSync } from 'node:fs'
const root = fileURLToPath(new URL('../public/',import.meta.url))
const audio = readdirSync(root+'audio')
const vocab = {...PU1_VOCAB,...PU2_VOCAB,...PU3_VOCAB}
const report = {units:0,entries:0,errors:[],textOnly:[],speechFallback:[]}
for(const [key,unit] of Object.entries(vocab)) {
  report.units++
  const seen=new Set()
  for(const word of unit.words) {
    report.entries++
    if(!word.word || !word.definition || !word.phonetic || seen.has(word.word)) report.errors.push(`${key}: invalid or duplicate entry ${word.word}`)
    seen.add(word.word)
    if(Boolean(word.image) !== word.has_image) report.errors.push(`${key}: inconsistent image flag for ${word.word}`)
    if(word.image && !existsSync(root+word.image.replace(/^\//,''))) report.errors.push(`${key}: missing ${word.image}`)
    if(!word.image) report.textOnly.push(`${key}: ${word.word}`)
    if(!findAudioFile(word.word,audio)) report.speechFallback.push(`${key}: ${word.word}`)
  }
}
console.log(JSON.stringify(report,null,2))
if(report.errors.length) process.exitCode=1
