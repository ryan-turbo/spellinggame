import { useEffect, useRef, useState } from 'react'
import { Download, Upload, Undo2 } from 'lucide-react'
import { Button } from './ui/button'
import { localDateKey } from '../lib/results'
import { MAX_BACKUP_BYTES, createBackup, parseBackup, backupSummary, applyBackup, canUndoImport, undoImport } from '../lib/backup'

export default function BackupControls({ onChange, revision }) {
  const input = useRef(null)
  const [pending, setPending] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [undoAvailable, setUndoAvailable] = useState(canUndoImport)
  useEffect(() => setUndoAvailable(canUndoImport()), [revision])

  function run(action) {
    setError(''); setMessage('')
    try { action() } catch (reason) { setError(reason.message || 'The backup could not be processed.') }
  }
  function download() {
    run(() => {
      const blob = new Blob([JSON.stringify(createBackup(), null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = `power-up-progress-${localDateKey()}.json`
      document.body.append(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('Backup file prepared. Keep it somewhere you can find on your other device.')
    })
  }
  async function selectFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPending(null); setMessage(''); setError('')
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('Choose a backup smaller than 2 MB.')
      const backup = parseBackup(await file.text())
      setPending({ backup, name: file.name, summary: backupSummary(backup) })
    } catch (reason) { setError(reason.message || 'This file could not be read.') }
  }
  function restore() {
    run(() => {
      applyBackup(pending.backup)
      setPending(null); setUndoAvailable(true); onChange()
      setMessage('Records imported. Undo import restores the records from before this import, including after a refresh.')
    })
  }
  function undo() {
    run(() => {
      undoImport(); setPending(null); setUndoAvailable(false); onChange()
      setMessage('Your records from before the import have been restored.')
    })
  }
  return (
    <section className="border border-border rounded-xl p-4 mb-6 bg-surface" aria-labelledby="backup-title">
      <h2 id="backup-title" className="text-base font-medium">Backup &amp; restore</h2>
      <p className="text-sm text-text-light mt-2 mb-4">Records stay in this browser. Export a file to keep a copy or move to another device.</p>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" size="sm" onClick={download}><Download size={16} /> Export backup</Button>
        <Button variant="outline" size="sm" onClick={() => input.current.click()}><Upload size={16} /> Import backup</Button>
        {undoAvailable && <Button variant="ghost" size="sm" onClick={undo}><Undo2 size={16} /> Undo import</Button>}
      </div>
      <input ref={input} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label="Choose a learning backup" onChange={selectFile} />
      {pending && <div className="mt-4 p-4 border border-border rounded-lg bg-bg-elevated">
        <h3 className="font-medium">Review this backup</h3>
        <p className="text-sm text-text-soft break-all mt-2">{pending.name}</p>
        <p className="text-sm text-text-light mt-2">Exported {new Date(pending.backup.exportedAt).toLocaleString()}</p>
        <p className="text-sm my-3">{pending.summary.attempts} attempts · {pending.summary.rounds} saved rounds · {pending.summary.marked} words marked learned</p>
        <p className="text-sm text-text-soft mb-4">Import replaces this browser’s current records. Export them first if you want to keep both copies.</p>
        <div className="flex flex-wrap gap-3"><Button size="sm" onClick={restore}>Replace current records</Button><Button variant="ghost" size="sm" onClick={() => setPending(null)}>Cancel</Button></div>
      </div>}
      {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
      {message && <p role="status" className="mt-4 text-sm text-text-soft">{message}</p>}
    </section>
  )
}
