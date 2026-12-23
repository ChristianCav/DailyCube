import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { randomScrambleForEvent } from 'cubing/scramble'
import { BarChart3, Box, Check, Copy, History, Maximize, Minimize, RefreshCw, Trash2, X } from 'lucide-react'
import { Cube } from './Cube'
import { useTimer } from './useTimer'
import '@fontsource-variable/inter'
import './style.css'

import { auth, useSessions, type Solve } from './sessions'
import { Account } from './Account'
import type { User } from '@supabase/supabase-js'
import { Pencil, Plus, UserRound } from 'lucide-react'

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
  const [user, setUser] = useState<User | null | undefined>(auth ? undefined : null)
  useEffect(() => {
    const listener = auth?.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => listener?.data.subscription.unsubscribe()
  }, [])
  if (user === undefined) return <p>Loading account…</p>
  return <Timer key={user?.id ?? 'guest'} user={user}/>
}

function Timer({ user }: { user: User | null }) {
  const { solves, sessions, current, busy, retry, switchTo, nameSession, change } = useSessions(user?.id)
  const locked = busy || !!retry
  const [scramble, setScramble] = useState('')
  const [error, setError] = useState(false)
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [panel, setPanel] = useState<'History' | 'Account' | 'New session' | 'Rename session' | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  function open(name: NonNullable<typeof panel>) {
    setPanel(name)
    dialog.current?.showModal()
  }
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

  const enabled = !!scramble && !panel && !locked
  const { phase, elapsed, controls } = useTimer(enabled, ms => {
    change({ id: crypto.randomUUID(), ms, scramble, date: new Date().toISOString(), penalty: 'OK' }, 'PUT')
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
          disabled={locked} onClick={() => change(solve, 'PATCH', { penalty: solve.penalty === penalty ? 'OK' : penalty })}>
          {penalty}
        </button>
      )}
      {panel === 'History' && <button aria-label="Edit time" disabled={locked} onClick={() => {
        const value = prompt('Raw time in seconds', String(solve.ms / 1000))
        if (value === null) return
        const ms = Math.round(Number(value) * 1000)
        if (!/^\d+(\.\d{1,3})?$/.test(value) || ms > 2147483647) return alert('Enter seconds with up to three decimal places.')
        change(solve, 'PATCH', { ms })
      }}><Pencil/></button>}
      <button disabled={locked} aria-label="Delete solve" onClick={() => {
        if (confirm('Delete this solve?')) change(solve, 'DELETE')
      }}><Trash2 size={15} /></button>
    </div>
  }

  return <main className={expanded ? 'expanded' : ''} onClick={event => {
    if (event.detail && event.target instanceof Element) event.target.closest('button')?.blur()
  }}>
    <header>
      <strong><span className="mark"><Box size={32} strokeWidth={2.4}/></span>DailyCube</strong>
      <nav>
        <button disabled={!idle} aria-label="History" onClick={() => open('History')}><History/><span>History</span></button>
        <button disabled={!idle || busy} aria-label={user ? 'Account' : 'Sign in'} onClick={() => open('Account')}>
          <UserRound/><span>{user ? 'Account' : 'Sign in'}</span></button>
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
        <button className={'timer ' + phase} disabled={!enabled} {...controls}>
          <span className={display.length > 6 ? 'long' : ''}>{display}</span>
          <small>{phase === 'ready' ? 'Release to start' :
            phase === 'holding' ? 'Keep holding…' :
            phase === 'running' ? 'Press space or tap to stop' :
            <><span className="desktop">Hold <kbd>Space</kbd> or press and hold here to start</span>
              <span className="mobile">Touch and hold to start</span></>}</small>
        </button>
        {last && idle && !panel && penalties(last)}
      </div>
      <div className="panels">
        <article className="preview">
          {scramble && <Cube scramble={scramble}/>}
        </article>
        <article className="session">
          <div className="sessionControls">
            <BarChart3/>
            <select aria-label="Session" disabled={!idle || locked} value={current}
              onChange={event => {
                void switchTo(event.target.value)
                event.currentTarget.blur()
              }}>
              {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button disabled={!idle || locked} aria-label="Rename session" onClick={() => open('Rename session')}><Pencil/></button>
            <button disabled={!idle || locked} aria-label="New session" onClick={() => open('New session')}><Plus/></button>
          </div>
          <div className="stats">
            <div>Solves<strong>{solves.length}</strong></div>
            <div>Best<strong>{Number.isFinite(best) ? format(best) : '—'}</strong></div>
            <div>Mean<strong>{Number.isFinite(mean) ? format(mean) : '—'}</strong></div>
          </div>
        </article>
      </div>
      {retry && <div role="alert">Session sync failed. Retry before leaving.<button onClick={retry}>Retry</button></div>}
      {busy && <small role="status">Syncing…</small>}
    </section>
    <dialog ref={dialog} onClose={() => setPanel(null)}>
      <h2>{panel === 'History' ? 'Solve history' : panel}<button aria-label="Close" onClick={() => dialog.current?.close()}><X/></button></h2>
      {panel === 'Account' && <Account email={user?.email}/>}
      {(panel === 'Rename session' || panel === 'New session') && <form onSubmit={event => {
        event.preventDefault()
        const name = String(new FormData(event.currentTarget).get('name')).trim()
        if (!name) return
        nameSession(name, panel === 'Rename session')
        dialog.current?.close()
      }}>
        <label>Session name<input name="name" autoFocus required maxLength={60} pattern=".*\S.*"
          defaultValue={panel === 'Rename session' ? sessions.find(s => s.id === current)?.name : ''}/></label>
        <button className="primary">Save</button>
      </form>}
      {panel === 'History' && !last && <p>Your solves will appear here.</p>}
      {panel === 'History' && retry && <button onClick={retry}>Sync failed · Retry</button>}
      {panel === 'History' && solves.map((s, index) => <section key={s.id}>
        <div className="row"><strong>#{solves.length - index} · {result(s)}</strong>{penalties(s)}</div>
        <small>{new Date(s.date).toLocaleString()} · Raw {format(s.ms)}</small>
        <p>{s.scramble}</p>
      </section>)}
    </dialog>
  </main>
}

createRoot(document.getElementById('root')!).render(<App/>)
