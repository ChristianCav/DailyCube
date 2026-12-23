import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const auth = url && key ? createClient(url, key).auth : null

export type Solve = {
  id: string
  ms: number
  date: string
  scramble: string
  penalty: 'OK' | '+2' | 'DNF'
}
type Session = { id: string, name: string }

async function request(user: string, path: string, method = 'GET', body?: object) {
  const session = (await auth?.getSession())?.data.session
  if (session?.user.id !== user) throw new Error('Sign in again.')
  const response = await fetch('/api/' + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + session.access_token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('Could not sync with DailyCube.')
  if (method === 'GET') return response.json()
}

const guestKey = 'dailycube.sessions.v1'
const legacyKey = 'dailycube.solves.v1'
function readGuest(): Session[] {
  const existing = localStorage.getItem(guestKey)
  if (existing) return JSON.parse(existing)
  const sessions = [{ id: 'guest', name: 'Practice' }]
  const solves: Solve[] = JSON.parse(localStorage.getItem(legacyKey) ?? '[]')
  localStorage.setItem(legacyKey, JSON.stringify(solves.map(s => ({ ...s, id: s.id ?? crypto.randomUUID() }))))
  localStorage.setItem(guestKey, JSON.stringify(sessions))
  return sessions
}

export function useSessions(user?: string) {
  const [sessions, setSessions] = useState<Session[]>([])
  const [current, setCurrent] = useState('')
  const [solves, setSolves] = useState<Solve[]>([])
  const [busy, setBusy] = useState(true)
  const [retry, setRetry] = useState<(() => void) | null>(null)
  const selection = 'dailycube.active.' + (user ?? 'guest')
  const solveKey = (id: string) => id === 'guest' ? legacyKey : 'dailycube.solves.' + id

  async function run(operation: () => Promise<void>) {
    setBusy(true)
    setRetry(null)
    try {
      await operation()
    } catch {
      setRetry(() => () => run(operation))
    } finally {
      setBusy(false)
    }
  }

  async function load(id: string) {
    const records: Solve[] = user ? await request(user, 'solves?session=' + id)
      : JSON.parse(localStorage.getItem(solveKey(id)) ?? '[]')
    localStorage.setItem(selection, id)
    setCurrent(id)
    setSolves(records)
  }

  useEffect(() => {
    void run(async () => {
      let list: Session[] = user ? await request(user, 'sessions') : readGuest()
      if (user && !list.length) {
        // Concurrent first logins create the same default session.
        await request(user, 'sessions/' + user, 'PUT', { name: 'Practice' })
        list = await request(user, 'sessions')
      }
      const selected = localStorage.getItem(selection)
      await load((list.find(s => s.id === selected) ?? list[0]).id)
      setSessions(list)
    })
  }, [user])

  function nameSession(name: string, rename: boolean) {
    const id = rename ? current : crypto.randomUUID()
    const list = rename ? sessions.map(s => s.id === id ? { id, name } : s) : [...sessions, { id, name }]
    void run(async () => {
      if (user) await request(user, 'sessions/' + id, rename ? 'PATCH' : 'PUT', { name })
      else localStorage.setItem(guestKey, JSON.stringify(list))
      if (!rename) await load(id)
      setSessions(list)
    })
  }

  function change(solve: Solve, method: 'PUT' | 'PATCH' | 'DELETE', patch?: Partial<Solve>) {
    const records = method === 'PUT' ? [solve, ...solves] :
      method === 'DELETE' ? solves.filter(s => s.id !== solve.id) :
      solves.map(s => s.id === solve.id ? { ...s, ...patch } : s)
    setSolves(records)
    void run(async () => {
      if (user) {
        const data = method === 'PUT' ? { ...solve, session_id: current } : patch
        await request(user, 'solves/' + solve.id, method, data)
      } else localStorage.setItem(solveKey(current), JSON.stringify(records))
    })
  }

  return { sessions, current, solves, busy, retry, nameSession, change,
    switchTo: (id: string) => run(() => load(id)) }
}
