import WordPicture from './components/WordPicture'
import { unitLabel, spellingGroups } from './lib/learning'
import PowerUpCompanion from './components/PowerUpCompanion'
import { findAudioFile } from './lib/media'
import audioFiles from './data/audio-files.json'
import { classifyResult } from './lib/results'
import { useState, useEffect, useCallback, useRef } from 'react'
import { VOCAB as PU2_VOCAB } from './data/pu2_vocab'
import { PU3_VOCAB } from './data/pu3_vocab'
import { PU1_VOCAB } from './data/pu1_vocab'
import { recordGameResult, loadStats } from './lib/stats'
import StatsPage from './pages/StatsPage'
import { Button } from './components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from './components/ui/card'
import { Badge } from './components/ui/badge'
import { Progress } from './components/ui/progress'
import { cn } from './lib/utils'
import { ArrowLeft, Volume2, Lightbulb, Flag, ChevronRight, Search, BookOpen, Trophy, Target, Zap, Star, Lock } from 'lucide-react'

const VOCAB = { ...PU1_VOCAB, ...PU2_VOCAB, ...PU3_VOCAB }
const getAllWordsForVocab = (key) => VOCAB[key]?.words || []
const getVocabData = (key) => VOCAB[key] || {}

// ─── 工具 ───────────────────────────────────────────────
let activeAudio = null
const speak = (text) => {
  activeAudio?.pause()
  window.speechSynthesis?.cancel()
  const fallback = () => {
    if (!window.speechSynthesis) return
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-GB'
    utterance.rate = 0.85
    const voices = window.speechSynthesis.getVoices()
    utterance.voice = voices.find(voice => voice.lang === 'en-GB') || null
    window.speechSynthesis.speak(utterance)
  }
  const filename = findAudioFile(text, audioFiles)
  if (!filename) { fallback(); return }
  const audio = new Audio(`/audio/${encodeURIComponent(filename)}`)
  activeAudio = audio
  audio.onerror = fallback
  audio.play().catch(() => {})
}

// ─── 键盘打字音效 ────────────────────────────────────────
let _audioCtx = null
let _audioCtxReady = false

const getAudioCtx = () => {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (_audioCtx.state === 'suspended') {
    _audioCtx.resume().then(() => { _audioCtxReady = true }).catch(() => {})
  } else {
    _audioCtxReady = true
  }
  return _audioCtx
}

const playKeySound = (pitch = 1) => {
  if (!_audioCtxReady) return
  try {
    const ctx = getAudioCtx()
    const now = ctx.currentTime
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012))
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const filt = ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.value = 1800 * pitch
    filt.Q.value = 3
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.45, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06)
    src.connect(filt).connect(gain).connect(ctx.destination)
    src.start(now)
    src.stop(now + 0.06)
  } catch {}
}

const playCorrectSound = () => {
  if (!_audioCtxReady) return
  try {
    const ctx = getAudioCtx()
    const now = ctx.currentTime
    [[329.63, 0], [392.0, 0.08], [523.25, 0.16]].forEach(([freq, delay]) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      g.gain.setValueAtTime(0.45, now + delay)
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.4)
      osc.connect(g).connect(ctx.destination)
      osc.start(now + delay)
      osc.stop(now + delay + 0.4)
    })
  } catch {}
}

// ─── 通用工具 ──────────────────────────────────────────
const shuffle = arr => {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
const loadProgress = () => {
  try {
    const value = JSON.parse(localStorage.getItem('pu2_progress') || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch { return {} }
}
const saveProgress = p => localStorage.setItem('pu2_progress', JSON.stringify(p))

// ─── 闪卡组件 ──────────────────────────────────────────
function FlashCard({ word, unitTitle, index, total, onSpeak }) {
  return (
    <div className="flex flex-col items-center gap-3.5 animate-fade-in">
      <div className="w-full flex justify-between text-sm">
        <span className="font-semibold text-primary">{unitTitle}</span>
        <span className="text-text-light">{index + 1} / {total}</span>
      </div>
      <Card className="flex flex-col items-center p-7 w-full max-w-[500px]">
        <WordPicture word={word} className="max-w-full max-h-[280px] object-contain bg-white rounded-lg p-4" />
        <span className="text-[30px] font-semibold tracking-normal text-center mt-4">{word.word}</span>
        <span className="text-[17px] text-primary text-center mt-1.5">{word.phonetic}</span>
        <div className="text-lg leading-relaxed text-center my-3.5 text-text">{word.definition}</div>
        <Button variant="primaryLight" size="icon" onClick={() => onSpeak(word.word)}>
          <Volume2 size={20} />
        </Button>
      </Card>
    </div>
  )
}

// ─── 字母输入框组件（短语按单词分组）──────────────────────
function LetterInput({ word, phonetic, onDone, disabled, vals, setVals, showFeedback }) {
  const syllables = spellingGroups(word)
  let globalIdx = 0
  const flat = []
  syllables.forEach(syl => {
    for (const ch of syl.letters) {
      flat.push({ ch: ch.toLowerCase(), globalIdx: globalIdx++ })
    }
  })
  const total = flat.length
  const inputsRef = useRef([])

  useEffect(() => {
    const t = setTimeout(() => inputsRef.current[0]?.focus(), 80)
    return () => clearTimeout(t)
  }, [word])

  useEffect(() => {
    if (!disabled) {
      const t = setTimeout(() => inputsRef.current[0]?.focus(), 60)
      return () => clearTimeout(t)
    }
  }, [disabled])

  const handleChange = (i, v) => {
    if (disabled) return
    const char = v.toLowerCase().slice(-1)
    const next = [...vals]
    next[i] = char
    setVals(next)
    if (char) playKeySound(0.7 + (i / total) * 0.8)
    if (char && i < total - 1) inputsRef.current[i + 1]?.focus()
    if (char && flat.every((_, index) => next[index])) onDone(next.join(''))
  }

  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !vals[i] && i > 0) inputsRef.current[i - 1]?.focus()
  }

  let letterCount = 0
  const sylBoxes = syllables.map(syl => {
    const count = syl.letters.length
    const boxes = []
    for (let j = 0; j < count; j++) {
      const gi = letterCount++
      const entered = vals[gi]?.toLowerCase()
      const expected = flat[gi].ch
      let cls = 'letter-box'
      if (entered && showFeedback) cls += entered === expected ? ' letter-correct' : ' letter-wrong'
      boxes.push(
        <input
          key={gi}
          ref={el => inputsRef.current[gi] = el}
          className={cls}
          value={vals[gi] || ''}
          onChange={e => handleChange(gi, e.target.value)}
          onKeyDown={e => handleKeyDown(gi, e)}
          maxLength={1}
          aria-label={`Letter ${gi + 1} of ${total}`}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          autoFocus={gi === 0}
        />
      )
    }
    return { boxes, ipa: syl.ipa }
  })

  return (
    <div className="syllable-group-row">
      {syllables.map((syl, si) => (
        <div key={si} className="syllable-group">
          {syl.ipa && <span className="syllable-ipa">{syl.ipa}</span>}
          <div className="syllable-boxes">
            {sylBoxes[si]?.boxes}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── 闯关游戏 ───────────────────────────────
function SpellingGame({ unitKey, unitTitle, allWords, onComplete, onBack, isReview = false, onReview }) {
  const [queue] = useState(() => shuffle([...new Map(allWords.map(word => [word.word.toLowerCase(), word])).values()]).slice(0, 10))
  const [current, setCurrent] = useState(0)
  const [score, setScore] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const [finished, setFinished] = useState(false)
  const [hintLevel, setHintLevel] = useState(0)
  const [wordResults, setWordResults] = useState([])
  const [submitted, setSubmitted] = useState(false)
  const [inputVals, setInputVals] = useState([])
  const w = queue[current] || { word: '', definition: '', phonetic: '' }

  useEffect(() => {
    if (finished || !w.word) return
    const t = setTimeout(() => speak(w.word), 400)
    return () => { clearTimeout(t); activeAudio?.pause(); window.speechSynthesis?.cancel() }
  }, [current, w.word, finished])

  useEffect(() => {
    setFeedback(null)
    setSubmitted(false)
    setInputVals(Array(w.word.length).fill(''))
  }, [current, w.word])

  const mistakes = useRef(0)
  const locked = useRef(false)
  const transitionTimer = useRef(null)
  const recorded = useRef(false)
  useEffect(() => () => clearTimeout(transitionTimer.current), [])

  const advance = useCallback((delay) => {
    if (transitionTimer.current || finished) return
    transitionTimer.current = setTimeout(() => {
      transitionTimer.current = null
      if (current + 1 >= queue.length) setFinished(true)
      else {
        locked.current = false
        mistakes.current = 0
        setCurrent(c => c + 1)
        setHintLevel(0)
        setSubmitted(false)
        setInputVals([])
      }
    }, delay)
  }, [current, queue.length])

  const handleDone = useCallback((typed) => {
    if (locked.current) return
    const expected = w.word.replace(/ /g, '')
    const correct = typed.toLowerCase() === expected.toLowerCase()
    if (typed.length !== expected.length) return
    if (!correct) { mistakes.current++; setFeedback('wrong'); return }
    locked.current = true
    setFeedback('correct')
    const result = classifyResult({ correct: true, mistakes: mistakes.current, hintLevel })
    if (result.correct) setScore(s => s + 1)
    setWordResults(r => [...r, { word: w.word, unitKey: w.unitKey || unitKey, ...result }])
    setSubmitted(true)
    playCorrectSound()
  }, [w.word, hintLevel])

  useEffect(() => {
    const handleEnter = e => {
      if (e.key !== 'Enter' || e.repeat) return
      if (submitted) { if (e.target?.closest('button')) return; e.preventDefault(); advance(150) }
      else handleDone(inputVals.join(''))
    }
    window.addEventListener('keydown', handleEnter)
    return () => window.removeEventListener('keydown', handleEnter)
  }, [submitted, advance, handleDone, inputVals])

  const giveUp = () => {
    if (locked.current) return
    locked.current = true
    setFeedback('skipped')
    setWordResults(r => [...r, { word: w.word, unitKey: w.unitKey || unitKey, ...classifyResult({ correct: false, mistakes: mistakes.current, hintLevel }) }])
    speak(w.word)
    setSubmitted(true)
  }

  useEffect(() => {
    if (!finished || recorded.current) return
    recorded.current = true
    const prog = loadProgress()
    const prev = prog[unitKey] || {}
    if (/^pu[123]u\d+$/.test(unitKey)) {
      prog[unitKey] = { ...prev, bestScore: Math.max(Number(prev.bestScore) || 0, score), completed: true }
      saveProgress(prog)
    }
    recordGameResult({ unitKey, score, total: queue.length, wordResults, mode: isReview ? 'review' : 'challenge' })
  }, [finished])

  if (!queue.length) return <div role="status">No words to practise. <Button onClick={onBack}>Back</Button></div>

  if (finished) {
    const pct = Math.round((score / queue.length) * 100)
    return (
      <div className="flex justify-center items-center min-h-[60vh] animate-scale-in">
        <Card className="p-11 text-center max-w-[380px] w-full border border-border rounded-[18px]">
          <h2 className="text-[30px] font-semibold mb-6">Round complete</h2>
          <div className="text-[64px] font-semibold text-primary leading-none tracking-normal">{score} / {queue.length}</div>
          <Progress value={score} max={queue.length} className="my-6 h-[10px]" indicatorClassName="bg-accent" />
          <p className="text-[15px] text-text-soft mb-3">{pct}% independently correct</p>
          <p className="text-xs text-text-soft mb-7">
            {wordResults.filter(r => r.outcome === 'retried').length} after retry · {wordResults.filter(r => r.outcome === 'hinted').length} with hints · {wordResults.filter(r => r.outcome === 'gaveUp').length} skipped
          </p>
          <p className="text-sm text-text-light mb-5">This round practises {queue.length} words, not the whole unit.</p>
          <div className="flex flex-wrap justify-center gap-3">
            {onReview && wordResults.some(result => !result.correct) && <Button onClick={() => onReview(wordResults.filter(result => !result.correct).map(result => ({ ...queue.find(word => word.word === result.word), unitKey: result.unitKey })))}>Practise these words</Button>}
            <Button variant="outline" onClick={onComplete}>Back to menu</Button>
          </div>
        </Card>
      </div>
    )
  }

  const hintText = hintLevel === 1 ? `First letter: ${w.word[0].toUpperCase()}...`
    : hintLevel === 2 ? `Answer: ${w.word}` : null

  return (
    <div className="flex flex-col items-center gap-3.5 animate-fade-in">
      <div className="w-full flex items-center gap-3.5">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft size={16} /> Back
        </Button>
        <span className="text-[15px] font-semibold flex-1">{isReview ? `${unitLabel(w.unitKey)} · Review` : unitTitle}</span>
        <span className="text-base font-semibold text-accent">{score} pts</span>
      </div>

      <Progress value={current} max={queue.length} />

      <div className={cn("phase-tag", feedback === 'correct' && 'phase-correct', feedback === 'wrong' && 'phase-wrong')}>
        {feedback === 'correct' ? 'Correct · Ready for the next word' : feedback === 'wrong' ? 'Try again' : feedback === 'skipped' ? `Answer: ${w.word}` : `Q${current + 1} / ${queue.length}`}
      </div>

      <Card className="w-full max-w-[480px] flex flex-col items-center p-7 gap-3">
        <WordPicture word={w} clue className="max-w-[200px] max-h-[200px] object-contain bg-white rounded-lg p-3" />
        <div className="text-base leading-relaxed text-center max-w-[440px] text-text">{w.definition}</div>
        <div className="text-base text-primary">{w.phonetic}</div>
      </Card>

      <Button variant="primaryLight" onClick={() => speak(w.word)}>
        <Volume2 size={16} /> Listen Again
      </Button>

      <LetterInput key={current} word={w.word} phonetic={w.phonetic} showFeedback={feedback === 'wrong' || submitted} onDone={handleDone} disabled={feedback === 'correct' || locked.current} vals={inputVals} setVals={setInputVals} />

      <div className="flex gap-2.5">
        <Button variant="coral" onClick={() => setHintLevel(h => Math.min(h + 1, 2))} disabled={hintLevel === 2 || locked.current}>
          <Lightbulb size={16} /> Hint {Math.min(hintLevel + 1, 2)}/2
        </Button>
        <Button variant="outline" onClick={giveUp} disabled={locked.current}>
          <Flag size={16} /> Give Up
        </Button>
      </div>
      {submitted && <Button onClick={() => advance(150)}>{current + 1 === queue.length ? 'See results' : 'Next word'} <ChevronRight size={16} /></Button>}
      {hintText && <div className="text-base text-coral font-semibold text-center">{hintText}</div>}
    </div>
  )
}

// ─── 辅助：单元闪卡浏览 ─────────────────────────────
function UnitFlashcardView({ unitKey, VOCAB, progress, refresh, startIdx = 0, onBack }) {
  const unit = VOCAB[unitKey]
  const words = (unit?.words || []).map(w => ({ ...w, unitTitle: `${unitLabel(unitKey)} · ${unit.title}` }))
  const [idx, setIdx] = useState(() => Math.max(0, Math.min(startIdx, words.length - 1)))
  const [mastered, setMastered] = useState(() => {
    const p = loadProgress()
    return p[unitKey]?.masteredWords || []
  })
  const saveM = useCallback((list) => {
    const p = loadProgress()
    p[unitKey] = { ...p[unitKey], masteredWords: list }
    saveProgress(p); refresh()
  }, [unitKey, refresh])
  const toggleM = () => {
    const word = words[idx].word
    const next = mastered.includes(word) ? mastered.filter(x => x !== word) : [...mastered, word]
    setMastered(next); saveM(next)
  }
  if (!words.length) return null
  return (
    <div className="animate-fade-in">
      {onBack && (
        <Button variant="ghost" size="sm" onClick={onBack} className="mb-3">
          <ArrowLeft size={16} /> Back to Unit List
        </Button>
      )}
      <FlashCard word={words[idx]} unitTitle={words[idx].unitTitle} index={idx} total={words.length} onSpeak={speak} />
      <div className="flex gap-2.5 justify-center mt-6">
        <Button variant="secondary" disabled={idx === 0} onClick={() => setIdx(i => Math.max(0, i - 1))}>
          ← Prev
        </Button>
        <Button variant={mastered.includes(words[idx].word) ? "gold" : "default"} onClick={toggleM}>
          {mastered.includes(words[idx].word) ? 'Marked as learned' : 'Mark as learned'}
        </Button>
        <Button variant="secondary" disabled={idx === words.length - 1} onClick={() => setIdx(i => Math.min(words.length - 1, i + 1))}>
          Next →
        </Button>
      </div>
    </div>
  )
}

// ─── 辅助：浏览全部词库 ────────────────────────────
function BrowseAllView({ VOCAB, PU1_VOCAB, PU2_VOCAB, PU3_VOCAB, progress, onBack, onFlashcard, onChallenge }) {
  const [courseFilter, setCourseFilter] = useState('pu1')
  const [unitFilter, setUnitFilter] = useState('pu1u0')

  const getUnitKeys = (course) => {
    const vocab = course === 'pu1' ? PU1_VOCAB : (course === 'pu2' ? PU2_VOCAB : PU3_VOCAB)
    return Object.keys(vocab || {})
  }

  const currentUnits = getUnitKeys(courseFilter)

  const getWords = () => {
    let words = []
    const vocab = courseFilter === 'pu1' ? PU1_VOCAB : (courseFilter === 'pu2' ? PU2_VOCAB : PU3_VOCAB)
    const unitKeys = getUnitKeys(courseFilter)
    if (unitFilter === 'all') {
      words = unitKeys.flatMap(k => vocab[k]?.words?.map((w, i) => ({...w, unitKey: k, wordIndexInUnit: i})) || [])
    } else {
      words = vocab[unitFilter]?.words?.map((w, i) => ({...w, unitKey: unitFilter, wordIndexInUnit: i})) || []
    }
    return words
  }

  const visible = getWords()

  return (
    <div className="max-w-[1080px] mx-auto animate-fade-in">
      <div className="flex items-center gap-3.5 mb-[20px]">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft size={16} />
        </Button>
        <h2 className="text-2xl font-semibold tracking-normal">All Words</h2>
      </div>

      {/* Course selector tabs */}
      <div className="flex gap-1.5 mb-3.5">
        {[
          { key: 'pu1', icon: BookOpen, label: 'PU1' },
          { key: 'pu2', icon: BookOpen, label: 'PU2' },
          { key: 'pu3', icon: BookOpen, label: 'PU3' },
        ].map(c => (
          <button
            key={c.key}
            onClick={() => { setCourseFilter(c.key); setUnitFilter(c.key === 'pu1' ? 'pu1u0' : (c.key === 'pu2' ? 'pu2u1' : 'pu3u1')) }}
            className={cn(
              "flex-1 rounded-md py-2.5 px-4 text-sm font-semibold cursor-pointer transition-colors duration-150 border-0",
              courseFilter === c.key
                ? "bg-surface text-text border border-border"
                : "bg-bg-deep text-text-light hover:bg-surface-hover hover:text-text-soft border border-border"
            )}
          >
            <c.icon size={18} /> {c.label}
          </button>
        ))}
      </div>

      {/* Unit filter tabs */}
      <div className="flex flex-wrap gap-2 mb-[20px]">
        <button
          onClick={() => setUnitFilter('all')}
          className={cn(
            "rounded-[18px] px-3.5 py-1.5 text-[13px] cursor-pointer transition-colors duration-150 border-0",
            unitFilter === 'all'
              ? "bg-primary text-white border border-border"
              : "bg-surface text-text-light border border-border hover:bg-surface-hover hover:text-text-soft"
          )}
        >
          All
        </button>
        {currentUnits.map(k => (
          <button
            key={k}
            onClick={() => setUnitFilter(k)}
            className={cn(
              "rounded-[18px] px-3.5 py-1.5 text-[13px] cursor-pointer transition-colors duration-150 border-0",
              unitFilter === k
                ? "bg-primary text-white border border-border"
                : "bg-surface text-text-light border border-border hover:bg-surface-hover hover:text-text-soft"
            )}
          >
            {k.replace(/^pu[123]u/, 'Unit ')}
          </button>
        ))}
      </div>

      <div className="text-center text-text-light mb-3.5 text-[13px]">
        {visible.length} words
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-3">
        {visible.map((w) => (
          <button type="button"
            key={`${w.unitKey}:${w.word}`}
            onClick={() => onFlashcard(w.unitKey, w.wordIndexInUnit)}
            className="bg-surface border border-border rounded-[10px] p-3 text-center cursor-pointer transition-colors duration-150 flex flex-col items-center gap-1.5 border border-border "
          >
            <WordPicture word={w} decorative className="w-14 h-14 object-contain bg-white rounded-md p-1" />
            <span className="text-[13px] font-semibold break-all leading-[1.3]">{w.word}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── 主 App ─────────────────────────────────────────────
if (window.speechSynthesis) {
  window.speechSynthesis.getVoices()
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices()
}

const COURSES = [
  {
    id: 'PU1', icon: BookOpen, title: 'Hello', subtitle: '183 Words · 10 Units',
    color: '#22c55e', bg: '#bbf7d0',
    units: ['pu1u0','pu1u1','pu1u2','pu1u3','pu1u4','pu1u5','pu1u6','pu1u7','pu1u8','pu1u9'],
    locked: false,
  },
  {
    id: 'PU2', icon: BookOpen, title: 'Meet the Family', subtitle: '168 Words · 9 Units',
    color: '#3b82f6', bg: '#dbeafe',
    units: ['pu2u1','pu2u2','pu2u3','pu2u4','pu2u5','pu2u6','pu2u7','pu2u8','pu2u9'],
    locked: false,
  },
  {
    id: 'PU3', icon: BookOpen, title: 'Welcome to Diversicus', subtitle: '143 Words · 9 Units',
    color: '#8b5cf6', bg: '#ede9fe',
    units: ['pu3u1','pu3u2','pu3u3','pu3u4','pu3u5','pu3u6','pu3u7','pu3u8','pu3u9'],
    locked: false,
  },
]

export default function App() {
  const [homeView, setHomeView] = useState('home')
  const [activeCourse, setActiveCourse] = useState(null)
  const [activeUnit, setActiveUnit] = useState(null)
  const [unitView, setUnitView] = useState(null)
  const [startWordIdx, setStartWordIdx] = useState(0)
  const [showStats, setShowStats] = useState(false)
  const [reviewWords, setReviewWords] = useState(null)
  const [reviewId, setReviewId] = useState(0)
  const startReview = words => { if (!words.length) return; setActiveCourse(null); setActiveUnit(null); setUnitView(null); setReviewWords(words); setReviewId(id => id + 1); setShowStats(false) }
  const [progress, setProgress] = useState(loadProgress)
  const refresh = () => setProgress(loadProgress())

  const audioInitedRef = useRef(false)
  const initOnInteraction = useCallback(() => {
    if (!audioInitedRef.current) {
      audioInitedRef.current = true
      const ctx = getAudioCtx()
      if (ctx.state === 'suspended') ctx.resume()
      _audioCtxReady = true
    }
  }, [])

  const onFirstClick = useCallback(() => initOnInteraction(), [initOnInteraction])

  if (reviewWords) return <div className="max-w-[720px] mx-auto px-4 py-8" onClick={onFirstClick}>
    <SpellingGame key={`review-${reviewId}`} unitKey="review" unitTitle="Words to practise" allWords={reviewWords} isReview onReview={startReview}
      onComplete={() => { setReviewWords(null); refresh(); setShowStats(true) }} onBack={() => { setReviewWords(null); refresh(); setShowStats(true) }} />
  </div>

  // ── 统计页面 ─────────────────────────────────────
  if (showStats) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-8" onClick={onFirstClick}>
        <StatsPage onReview={startReview} onSpeak={speak} onBack={() => { refresh(); setShowStats(false) }} />
      </div>
    )
  }

  // ── 第三级：闯关 / 闪卡 / 随机闯关 ─────────────
  if (activeCourse && unitView) {
    const words = unitView === 'random'
      ? (() => {
          const all = activeCourse.units.flatMap(k => (VOCAB[k]?.words || []).map(word => ({ ...word, unitKey: k })))
          const arr = [...all]
          for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]]
          }
          return arr.slice(0, 10)
        })()
      : (activeUnit ? getVocabData(activeUnit)?.words || [] : [])
    const title = unitView === 'random' ? `Random Challenge (10 words)`
      : unitView === 'flashcard' ? getVocabData(activeUnit)?.title
      : getVocabData(activeUnit)?.title
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-8" onClick={onFirstClick}>
        <Card className="p-6 mt-5">
          <div className="mb-3.5 pb-3 border-b border-border">
            <Button variant="ghost" size="sm" onClick={() => { setActiveCourse(null); setActiveUnit(null); setUnitView(null) }}>
              <ArrowLeft size={16} /> Back to Courses
            </Button>
          </div>
          {unitView === 'flashcard' && activeUnit && (
            <UnitFlashcardView
              unitKey={activeUnit} VOCAB={VOCAB} progress={progress} refresh={refresh}
              startIdx={startWordIdx} onBack={() => { setUnitView(null); setActiveUnit(null) }}
            />
          )}
          {(unitView === 'spelling' || unitView === 'random') && (
            <SpellingGame
              key={`${unitView}-${activeUnit || activeCourse.id}`}
              unitKey={activeUnit || `random-${activeCourse.id}`} unitTitle={`${activeUnit ? unitLabel(activeUnit) : activeCourse.id.replace('PU', 'Power Up ')} · ${title}`} allWords={words} onReview={startReview}
              onComplete={() => { refresh(); setUnitView(null); setActiveUnit(null) }}
              onBack={() => { setUnitView(null); setActiveUnit(null) }}
            />
          )}
        </Card>
      </div>
    )
  }

  // ── 第二级：课程内（单元列表） ─────────────────
  if (activeCourse) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-6" onClick={onFirstClick}>
        <Button variant="ghost" size="sm" onClick={() => { setActiveCourse(null); setActiveUnit(null); setUnitView(null) }} className="mb-4">
          <ArrowLeft size={16} /> Back to Courses
        </Button>

        <div className="flex items-center gap-4 bg-bg-deep rounded-[14px] p-5 mb-5 border border-border">
          <BookOpen size={32} className="text-primary" />
          <div>
            <h1 className="text-2xl font-semibold tracking-normal text-text">{activeCourse.id.replace('PU', 'Power Up ')} · {activeCourse.title}</h1>
            <p className="text-[13px] text-text-light mt-1">{activeCourse.units.reduce((sum, key) => sum + (VOCAB[key]?.words.length || 0), 0)} words · {activeCourse.units.length} units</p>
          </div>
        </div>

        <div className="mb-5">
          <button
            onClick={() => { setUnitView('random'); setActiveUnit(null) }}
            className="w-full flex items-center justify-center gap-2.5 bg-surface rounded-[14px] py-4 px-6 text-sm font-semibold text-text  tracking-normal cursor-pointer transition-colors duration-150 border-0 border border-border hover:bg-surface-hover border border-border"
          >
            <Zap size={18} /> Random Challenge (10 words)
          </button>
        </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
          {activeCourse.units.map(key => {
            const unit = VOCAB[key]
            if (!unit) return null
            const prog = progress[key] || {}
            const done = prog.completed
            const stars = prog.bestScore ? Math.min(3, Math.ceil(prog.bestScore / 4)) : 0
            return (
              <Card key={key} className={cn("p-4 flex flex-col gap-2 transition-colors duration-150  border border-border", done && "border border-border")}>
                <div className="flex items-center justify-between">
                  <Badge variant={done ? "success" : "default"}>
                    {unitLabel(key)}
                  </Badge>
                  {done && <span className="flex gap-1 text-primary" aria-label={`${stars} stars`}>{Array.from({length: stars}, (_, i) => <Star key={i} size={16} />)}</span>}
                </div>
                <div className="py-1.5 px-2 rounded-md bg-bg-deep">
                  <h3 className="text-[15px] font-semibold text-text leading-[1.3]">{unit.title}</h3>
                </div>
                <p className="text-xs text-text-light ml-2 my-0.5">{unit.words.length} words{done ? ' · Round practised' : ''}</p>
                <div className="flex gap-2 mt-1.5">
                  <button
                    onClick={() => { setActiveUnit(key); setUnitView('spelling') }}
                    className="flex flex-col items-center gap-1 flex-1 py-2.5 px-2 rounded-[10px] cursor-pointer border-0 text-xs font-semibold  tracking-normal transition-colors duration-150 bg-primary-light text-primary hover:bg-[rgba(49,91,70,0.12)] active:scale-[0.96]"
                  >
                    <Target size={20} />
                    <span>Challenge</span>
                  </button>
                  <button
                    onClick={() => { setStartWordIdx(0); setActiveUnit(key); setUnitView('flashcard') }}
                    className="flex flex-col items-center gap-1 flex-1 py-2.5 px-2 rounded-[10px] cursor-pointer border-0 text-xs font-semibold  tracking-normal transition-colors duration-150 bg-coral-bg text-coral hover:bg-[rgba(49,91,70,0.08)] active:scale-[0.96]"
                  >
                    <BookOpen size={20} />
                    <span>Learn</span>
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      </div>
    )
  }

  // ── 首页 ────────────────────────────────
  return (
    <div className="max-w-[1080px] mx-auto px-6 py-8 pb-16" onClick={onFirstClick}>
      {/* Header */}
      <header className="py-8 sm:py-12">
        <div className="learning-brand"><strong>Power Up</strong><span>1</span><span>2</span><span>3</span><small>Vocabulary companion</small></div>
        <h1 className="text-4xl sm:text-5xl font-medium tracking-normal leading-[1.1] text-text">Spelling Academy</h1>
        <p className="text-[15px] text-text-light mt-2 font-normal">Picture cards and spelling practice for Power Up 1–3</p>
      </header>

      {/* Navigation Tabs */}
      <div className="flex gap-1 p-1 bg-bg-deep rounded-[10px] border border-border mb-7">
        <button
          onClick={() => setHomeView('home')}
          className={cn(
            "flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-md text-[13px] font-medium cursor-pointer transition-colors duration-150 border-0",
            homeView === 'home' ? "bg-surface text-text border border-border" : "bg-transparent text-text-light hover:bg-surface-hover hover:text-text-soft"
          )}
        >
          <BookOpen size={16} /> Courses
        </button>
        <button
          onClick={() => setHomeView('browse')}
          className={cn(
            "flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-md text-[13px] font-medium cursor-pointer transition-colors duration-150 border-0",
            homeView === 'browse' ? "bg-surface text-text border border-border" : "bg-transparent text-text-light hover:bg-surface-hover hover:text-text-soft"
          )}
        >
          <Search size={16} /> Browse All
        </button>
        <button
          onClick={() => setShowStats(true)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-md text-[13px] font-medium cursor-pointer transition-colors duration-150 border-0 bg-transparent text-text-light hover:bg-surface-hover hover:text-text-soft"
        >
          <Trophy size={16} /> My Progress
        </button>
      </div>

      {homeView === 'browse' ? (
        <BrowseAllView
          VOCAB={VOCAB} PU1_VOCAB={PU1_VOCAB} PU2_VOCAB={PU2_VOCAB} PU3_VOCAB={PU3_VOCAB}
          progress={progress} onBack={() => setHomeView('home')}
          onFlashcard={(unitKey, wordIdx = 0) => {
            let course = 'PU3'
            if (unitKey.startsWith('pu1u')) course = 'PU1'
            else if (unitKey.startsWith('pu2u')) course = 'PU2'
            setActiveUnit(unitKey); setActiveCourse(COURSES.find(c => c.id === course)); setUnitView('flashcard'); setStartWordIdx(wordIdx)
          }}
          onChallenge={(unitKey) => {
            let course = 'PU3'
            if (unitKey.startsWith('pu1u')) course = 'PU1'
            else if (unitKey.startsWith('pu2u')) course = 'PU2'
            setActiveUnit(unitKey); setActiveCourse(COURSES.find(c => c.id === course))
          }}
        />
      ) : (
        <>
          {/* Course Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {COURSES.map(course => (
              <button key={course.id} className="course-card" disabled={course.locked} onClick={() => setActiveCourse(course)}>
                <div className="flex items-center justify-between"><Badge variant="secondary">{course.id}</Badge><BookOpen size={18} className="text-text-light" /></div>
                <div><h2 className="text-2xl font-medium text-text">{course.title}</h2>
                  <p className="text-sm text-text-light mt-2">{course.units.reduce((sum, key) => sum + (VOCAB[key]?.words.length || 0), 0)} words · {course.units.length} units</p>
                </div>
                <div className="course-preview">
                  {(VOCAB[course.units[0]]?.words || []).slice(0, 3).map(word => (
                    <div key={word.word} className="flex flex-col items-center gap-2">
                      <WordPicture word={word} decorative />
                      <span>{word.word}</span>
                    </div>
                  ))}
                </div>
                <span className="course-action">{course.locked ? 'Coming soon' : 'Explore units'}<ChevronRight size={18} /></span>
              </button>
            ))}
          </div>

          <PowerUpCompanion />
        </>
      )}

      <div className="text-center text-[13px] text-text-muted mt-12 p-3 bg-surface rounded-md">
        bug feedback/班级群，请加微信：sugarbomb2017
      </div>
    </div>
  )
}
