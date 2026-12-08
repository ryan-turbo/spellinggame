import { useState } from 'react'
import { imageSource } from '../lib/learning'

export default function WordPicture({ word, className, clue = false, decorative = false }) {
  const src = imageSource(word)
  const [failed, setFailed] = useState(null)
  if (!src || failed === src) return clue ? <p className="text-sm text-text-light">Listen and read the clue.</p> : null
  return <><img src={src} alt={decorative ? '' : clue ? 'Vocabulary illustration' : word.word} className={className} onError={() => setFailed(src)} loading={clue ? 'eager' : 'lazy'} decoding="async" />{!decorative && word.image_source === 'generated' && <span className="text-xs text-text-light">Supplementary illustration</span>}</>
}
