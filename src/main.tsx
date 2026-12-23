import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { randomScrambleForEvent } from 'cubing/scramble'
import { BarChart3, Box, Check, Copy, History, Maximize, Minimize, RefreshCw, Trash2, X } from 'lucide-react'
import { Cube } from './Cube'
import { useTimer } from './useTimer'
import '@fontsource-variable/inter'
import './style.css'

type Penalty = 'OK' | '+2' | 'DNF'
type Solve = { ms: number, date: string, scramble: string, penalty: Penalty }
const storageKey = 'dailycube.solves.v1'

function readSolves(): Solve[] {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '[]')
  } catch {
    return []
  }
}

function format(ms: number) {
  const minutes = Math.floor(ms / 60000)
  const seconds = String(Math.floor(ms / 1000) % 60)
  const fraction = String(Math.floor(ms / 10) % 100).padStart(2, '0')
  return (minutes ? minutes + ':' + seconds.padStart(2, '0') : seconds) + '.' + fraction
}

function adjusted(solve: Solve) {
  return solve.ms + (solve.penalty === '+2' ? 2000 : 0)
}

function result(solve: Solve) {
  if (solve.penalty === 'DNF') return 'DNF'
  return format(adjusted(solve)) + (solve.penalty === '+2' ? '+' : '')
}

function App() {
  const [solves, setSolves] = useState(readSolves)
  const [storageError, setStorageError] = useState(false)
  const [scramble, setScramble] = useState('')
  const [error, setError] = useState(false)
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [history, setHistory] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const last = solves[0]

  async function next() {
    setScramble('')
    setError(false)
    setCopied(false)
    try {
      setScramble((await randomScrambleForEvent('333')).toString())
    } catch {
      setError(true)
    }
  }

  useEffect(() => { void next() }, [])

  function save(records: Solve[]) {
    setSolves(records)
    try {
      localStorage.setItem(storageKey, JSON.stringify(records))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  const { phase, elapsed, controls } = useTimer(!!scramble && !history, ms => {
    save([{ ms, scramble, date: new Date().toISOString(), penalty: 'OK' }, ...solves])
    void next()
  })
  const idle = phase === 'idle'
  const display = idle && last ? result(last) : format(phase === 'running' ? elapsed : 0)
  const { best, mean } = useMemo(() => {
    const valid = solves.filter(s => s.penalty !== 'DNF').map(adjusted)
    return {
      best: valid.reduce((a, b) => Math.min(a, b), Infinity),
      mean: valid.reduce((a, b) => a + b, 0) / valid.length,
    }
  }, [solves])

  function penalties(solve: Solve) {
    return <div className="penalties">
      {(['+2', 'DNF'] as const).map(penalty =>
        <button key={penalty} aria-pressed={solve.penalty === penalty}
          onClick={() => save(solves.map(s => s === solve ?
            { ...s, penalty: s.penalty === penalty ? 'OK' : penalty } : s))}>
          {penalty}
        </button>
      )}
      <button aria-label="Delete solve" onClick={() => {
        if (confirm('Delete this solve?')) save(solves.filter(s => s !== solve))
      }}><Trash2 size={15} /></button>
    </div>
  }

  return <main className={expanded ? 'expanded' : ''} onClick={event => {
    if (event.detail && event.target instanceof Element) event.target.closest('button')?.blur()
  }}>
    <header>
      <strong><span className="mark"><Box size={32} strokeWidth={2.4}/></span>DailyCube</strong>
      <nav>
        <button disabled={!idle} onClick={() => {
          setHistory(true)
          dialog.current?.showModal()
        }}><History/>History</button>
        <button disabled={!idle} aria-label={expanded ? 'Exit focus mode' : 'Focus mode'}
          onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize/> : <Maximize/>}</button>
      </nav>
    </header>
    <section className="workspace">
      <div className="scramble">
        <div className="tools">
          <b><span className="gridIcon"/>3×3</b>
          <button disabled={!idle || !scramble} aria-label="Copy scramble" onClick={async () => {
            try {
              await navigator.clipboard.writeText(scramble)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            } catch {
              alert('Select the scramble text to copy it manually.')
            }
          }}>{copied ? <Check/> : <Copy/>}</button>
          <button aria-label="New scramble" disabled={!idle || (!scramble && !error)} onClick={next}><RefreshCw/></button>
        </div>
        <p>{scramble || (error ? 'Scramble failed. Press refresh to retry.' : 'Generating scramble…')}</p>
      </div>
      <div className="center">
        <button className={'timer ' + phase} disabled={!scramble || history} {...controls}>
          <span className={display.length > 6 ? 'long' : ''}>{display}</span>
          <small>{phase === 'ready' ? 'Release to start' :
            phase === 'holding' ? 'Keep holding…' :
            phase === 'running' ? 'Press space or tap to stop' :
            <><span className="desktop">Hold <kbd>Space</kbd> or press and hold here to start</span>
              <span className="mobile">Touch and hold to start</span></>}</small>
        </button>
        {last && idle && penalties(last)}
      </div>
      <div className="panels">
        <article className="preview">
          {scramble && <Cube scramble={scramble}/>}
        </article>
        <article className="session">
          <h2><BarChart3/>Session</h2>
          <div className="stats">
            <div>Solves<strong>{solves.length}</strong></div>
            <div>Best<strong>{Number.isFinite(best) ? format(best) : '—'}</strong></div>
            <div>Mean<strong>{Number.isFinite(mean) ? format(mean) : '—'}</strong></div>
          </div>
        </article>
      </div>
      {storageError && <p role="alert">Browser storage unavailable. New changes are in memory only.</p>}
    </section>
    <dialog ref={dialog} onClose={() => setHistory(false)}>
      <h2>Solve history<button aria-label="Close" onClick={() => dialog.current?.close()}><X/></button></h2>
      {!last && <p>Your solves will appear here.</p>}
      {history && solves.map((s, index) => <section key={s.date}>
        <div className="row"><strong>#{solves.length - index} · {result(s)}</strong>{penalties(s)}</div>
        <small>{new Date(s.date).toLocaleString()} · Raw {format(s.ms)}</small>
        <p>{s.scramble}</p>
      </section>)}
    </dialog>
  </main>
}

createRoot(document.getElementById('root')!).render(<App/>)
