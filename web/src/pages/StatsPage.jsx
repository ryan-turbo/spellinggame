import BackupControls from '../components/BackupControls'
import { UNDO_KEY } from '../lib/backup'
import { unitLabel, wordEvidence, wordStatus, reviewQueue } from '../lib/learning'
import { localDateKey } from '../lib/results'
/**
 * 单词成果统计页面 - shadcn 风格重构
 * 布局：顶部概览 → 7天趋势 → 单元进度(可展开) → 易错词
 */
import { useState } from 'react'
import { VOCAB as PU2_VOCAB } from '../data/pu2_vocab'
import { PU1_VOCAB } from '../data/pu1_vocab'
import { PU3_VOCAB } from '../data/pu3_vocab'
const VOCAB = { ...PU1_VOCAB, ...PU2_VOCAB, ...PU3_VOCAB }
import { Button } from '../components/ui/button'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { cn } from '../lib/utils'
import { ArrowLeft, TrendingUp, BookOpen, Award, AlertTriangle, ChevronDown, ChevronRight, Star, Trash2, Trophy } from 'lucide-react'

import { loadStats, recordGameResult } from '../lib/stats'
export { loadStats, recordGameResult } from '../lib/stats'
const STATS_KEY = 'pu2_stats'

// ─── 图表组件 ───────────────────────────────────────
function DonutChart({ percent, size = 100, color = '#315b46', label }) {
  const r = (size - 12) / 2
  const cx = size / 2, cy = size / 2
  const circumference = 2 * Math.PI * r
  const offset = circumference * (1 - Math.min(100, Math.max(0, percent)) / 100)
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(38,44,39,0.10)" strokeWidth="10" />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cy})`} />
        <text x={cx} y={cy + 4} textAnchor="middle" fontSize="20" fontWeight="500" fill={color}>{Math.round(percent)}%</text>
      </svg>
      {label && <div className="text-xs text-text-light">{label}</div>}
    </div>
  )
}

function CombinedBarChart({ data }) {
  const maxSessions = Math.max(...data.map(day => day.sessions), 1)
  return (
    <table className="trend-table" aria-label="Daily practice and independent accuracy">
      <thead><tr><th scope="col">Day</th><th scope="col">Rounds</th><th scope="col">Accuracy</th></tr></thead>
      <tbody>{data.map(day => (
        <tr key={day.date}>
          <th scope="row" className="font-normal">{day.label}</th>
          <td><div className="trend-count"><div className="trend-track" aria-hidden="true"><span style={{ width: `${day.sessions / maxSessions * 100}%` }} /></div>{day.sessions}</div></td>
          <td>{day.sessions ? `${day.accuracy}%` : '—'}</td>
        </tr>
      ))}</tbody>
    </table>
  )
}

// ─── 单元进度展开卡片 ─────────────────────────────────
function UnitProgressCard({ unitKey, unit, stats, unitMastered }) {
  const [expanded, setExpanded] = useState(false)
  const best = stats.unitBest[unitKey]
  const words = unit?.words || []
  const totalWords = words.length

  const wordStats = words.map(w => {
    const attempts = wordEvidence(stats, unitKey, w.word)
    const pct = attempts ? Math.round((attempts.correct / attempts.attempts) * 100) : 0
    const status = wordStatus(stats, unitKey, w.word, unitMastered)
    const mastered = status === 'marked' || status === 'secure'
    return { word: w.word, pct, mastered, status, attempts: attempts?.attempts || 0 }
  })

  const masteredList = wordStats.filter(w => w.mastered)
  const needPracticeList = wordStats.filter(w => !w.mastered && w.pct < 60 && w.attempts > 0)
  const learningList = wordStats.filter(w => !w.mastered && w.attempts > 0 && w.pct >= 60)

  const masteredPct = totalWords ? Math.round((masteredList.length / totalWords) * 100) : 0
  const learningPct = totalWords ? Math.round(learningList.length / totalWords * 100) : 0
  const needPct = totalWords ? Math.round((needPracticeList.length / totalWords) * 100) : 0

  const stars = best ? Math.min(3, Math.ceil(best.score / 4)) : 0

  return (
    <div className={cn(
      "bg-bg-elevated rounded-[10px] overflow-hidden transition-colors duration-150 border border-border border border-border",
      expanded && "bg-surface border border-border"
    )}>
      <button type="button" className="w-full text-left flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 cursor-pointer" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="default" className="text-xs">{unitLabel(unitKey)}</Badge>
          <span className="text-sm font-semibold text-text">{unit?.title || ''}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex gap-1">
            {[1,2,3].map(s => (
              <Star key={s} size={16} className={s <= stars ? 'text-primary fill-primary' : 'text-text-muted'} />
            ))}
          </div>
          <span className="text-xs text-text-light min-w-[40px] text-right">{best ? `${best.score}/${best.total}` : '—'}</span>
          <span className="text-xs text-text-light">
            {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
        </div>
      </button>

      {/* 进度条 */}
      <div className="h-[5px] bg-bg-deep rounded-[3px] flex mx-4 overflow-hidden border border-border">
        <div className="h-full bg-accent" style={{ width: masteredPct + '%' }} />
        <div className="h-full bg-text-muted" style={{ width: learningPct + '%' }} />
        <div className="h-full bg-danger" style={{ width: needPct + '%' }} />
      </div>
      <div className="flex justify-between px-4 py-2 text-xs">
        <span className="flex items-center gap-1 text-accent">{masteredList.length} learned</span>
        <span className="flex items-center gap-1 text-primary">{learningList.length} learning</span>
        <span className="flex items-center gap-1 text-danger">{needPracticeList.length} need</span>
      </div>

      <p className="px-4 pb-3 text-xs text-text-light">{wordStats.filter(w => w.status === 'new').length} not yet practised</p>

      {expanded && (
        <div className="px-4 pb-4 pt-1 border-t border-border">
          {masteredList.length > 0 && (
            <div className="mt-3.5">
              <h4 className="text-xs font-semibold text-text-soft mb-2">Learned ({masteredList.length})</h4>
              <div className="flex flex-wrap gap-1">
                {masteredList.map(w => (
                  <Badge key={w.word} variant="success" className="rounded-[14px] px-2.5 py-1 text-xs">{w.word}</Badge>
                ))}
              </div>
            </div>
          )}
          {learningList.length > 0 && (
            <div className="mt-3.5">
              <h4 className="text-xs font-semibold text-text-soft mb-2">Learning ({learningList.length})</h4>
              <div className="flex flex-wrap gap-1">
                {learningList.map(w => (
                  <Badge key={w.word} variant="default" className="rounded-[14px] px-2.5 py-1 text-xs">{w.word}</Badge>
                ))}
              </div>
            </div>
          )}
          {needPracticeList.length > 0 && (
            <div className="mt-3.5">
              <h4 className="text-xs font-semibold text-text-soft mb-2">Need Practice ({needPracticeList.length})</h4>
              <div className="flex flex-wrap gap-1">
                {needPracticeList.map(w => (
                  <Badge key={w.word} variant="destructive" className="rounded-[14px] px-2.5 py-1 text-xs">
                    {w.word} <small className="text-xs opacity-70 ml-1">{w.pct}%</small>
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {totalWords === 0 && <p className="text-xs text-text-light text-center py-2.5">No words in this unit</p>}
        </div>
      )}
    </div>
  )
}

// ─── 主页面 ─────────────────────────────────────────
export default function StatsPage({ onBack, onReview, onSpeak }) {
  const [stats, setStats] = useState(loadStats)
  const refresh = () => setStats(loadStats())

  const unitKeys = Object.keys(VOCAB)
  const totalWords = unitKeys.reduce((a, k) => a + (VOCAB[k]?.words?.length || 0), 0)
  const completedUnits = unitKeys.filter(k => stats.unitBest[k] || Object.keys(stats.unitWordAttempts[k] || {}).length > 0).length
  const accuracy = stats.totalAttempts > 0 ? Math.round((stats.totalCorrect / stats.totalAttempts) * 100) : 0
  let progress = {}
  try { progress = JSON.parse(localStorage.getItem('pu2_progress') || '{}') || {} } catch {}
  const masteredCount = unitKeys.reduce((sum, key) => sum + VOCAB[key].words.filter(w => ['marked', 'secure'].includes(wordStatus(stats, key, w.word, progress[key]?.masteredWords))).length, 0)

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    return localDateKey(d)
  })

  const trendData = last7Days.map(date => {
    const daySessions = stats.sessions.filter(s => s.date === date)
    const correct = daySessions.reduce((a, s) => a + s.correct, 0)
    const total = daySessions.reduce((a, s) => a + s.total, 0)
    return {
      date, label: date.slice(5),
      sessions: daySessions.length,
      accuracy: total > 0 ? Math.round((correct / total) * 100) : 0
    }
  })

  const hardWords = reviewQueue(VOCAB, stats)

  const noData = stats.totalAttempts === 0 && masteredCount === 0

  return (
    <div className="max-w-[720px] mx-auto px-4 pb-12 min-h-screen animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3 mb-[24px]">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft size={20} />
        </Button>
        <h1 className="text-[22px] font-semibold tracking-normal text-text">
          <Trophy size={20} className="inline mr-1.5 text-coral" />
          My Progress
        </h1>
      </div>

      <BackupControls onChange={refresh} revision={stats} />

      {noData ? (
        <div className="text-center py-12 px-5 text-text-soft">
          <div className="text-[56px] mb-4"><TrendingUp size={56} className="mx-auto text-text-muted" /></div>
          <h2 className="text-lg mb-2 text-text font-semibold">No data yet</h2>
          <p className="mb-5 text-[15px]">Complete some challenges to see your stats!</p>
          <Button onClick={onBack}>Start Learning</Button>
        </div>
      ) : (
        <>
          {/* Overview Grid */}
          <div className="grid grid-cols-2 gap-3 mb-[24px]">
            <Card className="col-span-2 flex items-center justify-center gap-[20px] p-[20px] bg-primary-light border border-border">
              <DonutChart percent={accuracy} size={90} color="#315b46" />
              <div className="flex flex-col">
                <div className="text-[32px] font-semibold text-primary leading-none">{accuracy}%</div>
                <div className="text-xs text-text-soft">Independent Accuracy</div>
              </div>
            </Card>

            <Card className="flex items-center gap-3 p-4">
              <Award size={28} className="text-primary" />
              <div className="flex flex-col">
                <div className="text-[32px] font-semibold text-primary leading-none">{stats.totalAttempts}</div>
                <div className="text-xs text-text-soft">Total Attempts</div>
              </div>
            </Card>

            <Card className="flex items-center gap-3 p-4">
              <BookOpen size={28} className="text-accent" />
              <div className="flex flex-col">
                <div className="text-[32px] font-semibold text-primary leading-none">
                  {completedUnits}<span className="text-sm text-text-light font-normal">/{unitKeys.length}</span>
                </div>
                <div className="text-xs text-text-soft">Units Practised</div>
              </div>
            </Card>

            <Card className="flex items-center gap-3 p-4">
              <Star size={28} className="text-coral" />
              <div className="flex flex-col">
                <div className="text-[32px] font-semibold text-primary leading-none">
                  {masteredCount}<span className="text-sm text-text-light font-normal">/{totalWords}</span>
                </div>
                <div className="text-xs text-text-soft">Words Learned</div>
              </div>
            </Card>
          </div>

          <p className="text-sm text-text-light mb-6">Learned means marked on a flashcard, or at least 80% independent accuracy over 3 or more attempts. A completed round does not mean the whole unit is mastered.</p>
          {/* 7 Day Trend */}
          <Card className="mb-3.5 p-[20px]">
            <h2 className="text-[13px] font-semibold text-text mb-3.5">
              <TrendingUp size={14} className="inline mr-1.5" /> Last 7 Days
            </h2>
            <p className="text-sm text-text-light mb-4">Practice rounds and independent answers, shown separately.</p>
            <CombinedBarChart data={trendData} width={440} height={180} />
          </Card>

          {/* Unit Progress */}
          <Card className="mb-3.5 p-[20px]">
            <h2 className="text-[13px] font-semibold text-text mb-3.5">
              <BookOpen size={14} className="inline mr-1.5" /> Unit Progress
            </h2>
            <div className="flex flex-col gap-2.5">
              {unitKeys.map(key => {
                const unit = VOCAB[key]
                if (!unit) return null
                return (
                  <UnitProgressCard
                    key={key} unitKey={key} unit={unit} stats={stats}
                    unitMastered={progress[key]?.masteredWords}
                  />
                )
              })}
            </div>
          </Card>

          {/* Hard Words */}
          {hardWords.length > 0 && (
            <Card className="mb-3.5 p-[20px] bg-danger-bg border border-border">
              <h2 className="text-[13px] font-semibold text-text mb-3.5">
                <AlertTriangle size={14} className="inline mr-1.5 text-danger" /> Needs More Practice
              </h2>
              <p className="text-sm text-text-soft mb-4">{hardWords.length} words below 60% independent accuracy. Practise up to 10 at a time.</p>
              <Button onClick={() => onReview(hardWords)}>Practise these words</Button>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                {hardWords.slice(0, 12).map(w => (
                  <div key={w.word} className="bg-surface border border-border rounded-lg p-3">
                    <p className="font-medium">{w.word}</p>
                    <p className="text-xs text-text-light my-2">{unitLabel(w.unitKey)} · {Math.round(w.accuracy * 100)}%</p>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="ghost" size="sm" onClick={() => onSpeak(w.word)}>Listen</Button>
                      <Button variant="outline" size="sm" onClick={() => onReview([w])}>Practise</Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between py-3.5">
            <p className="text-xs text-text-light">
              {stats.firstVisit && `Since ${stats.firstVisit} · `}{stats.totalAttempts} attempts
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => { if (confirm('Reset all progress?')) { localStorage.removeItem(STATS_KEY); localStorage.removeItem('pu2_progress'); localStorage.removeItem(UNDO_KEY); refresh() } }}
            >
              <Trash2 size={12} /> Reset
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
