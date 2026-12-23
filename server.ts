import express from 'express'
import { createClient } from '@supabase/supabase-js'
import { loadEnv } from 'vite'

const dev = process.argv.includes('--dev')
const env = loadEnv(dev ? 'development' : 'production', process.cwd())
const url = env.VITE_SUPABASE_URL
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
const app = express()
const api = express.Router()
app.use('/api', api)
api.use(express.json())

function client(token: string) {
  return createClient(url, key, {
    global: { headers: { Authorization: 'Bearer ' + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

api.use(async (req, res, next) => {
  if (!url || !key) return res.sendStatus(503)
  const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return res.sendStatus(401)
  const db = client(token)
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user) return res.sendStatus(401)
  res.locals.db = db
  res.set('Cache-Control', 'no-store')
  next()
})

// Use stable page ordering so the Data API row limit never truncates history.
api.get('/:table', async (req, res) => {
  const db: ReturnType<typeof client> = res.locals.db
  const table = req.params.table
  if (table !== 'solves' && table !== 'sessions') return res.sendStatus(404)
  const rows: unknown[] = []
  for (;;) {
    const query = table === 'sessions'
      ? db.from(table).select('id,name').order('created_at')
      : db.from(table).select('id,date,ms,penalty,scramble').eq('session_id', req.query.session).order('date')
    const { data } = await query.order('id').range(rows.length, rows.length + 499).throwOnError()
    if (!data.length) break
    rows.push(...data)
  }
  res.json(table === 'solves' ? rows.reverse() : rows)
})

api.put('/sessions/:id', async (req, res) => {
  const db: ReturnType<typeof client> = res.locals.db
  await db.from('sessions').upsert({ id: req.params.id, name: req.body.name },
    { onConflict: 'owner,id', ignoreDuplicates: true }).throwOnError()
  res.sendStatus(204)
})

api.patch('/sessions/:id', async (req, res) => {
  const db: ReturnType<typeof client> = res.locals.db
  await db.from('sessions').update({ name: req.body.name }).eq('id', req.params.id)
    .select('id').single().throwOnError()
  res.sendStatus(204)
})

api.put('/solves/:id', async (req, res) => {
  const db: ReturnType<typeof client> = res.locals.db
  const { session_id, date, ms, penalty, scramble } = req.body
  await db.from('solves').upsert({ id: req.params.id, session_id, date, ms, penalty, scramble },
    { onConflict: 'owner,id', ignoreDuplicates: true }).throwOnError()
  res.sendStatus(204)
})

api.patch('/solves/:id', async (req, res) => {
  const db: ReturnType<typeof client> = res.locals.db
  const { ms, penalty } = req.body
  await db.from('solves').update({ ms, penalty }).eq('id', req.params.id)
    .select('id').single().throwOnError()
  res.sendStatus(204)
})

api.delete('/solves/:id', async (req, res) => {
  const db: ReturnType<typeof client> = res.locals.db
  await db.from('solves').delete().eq('id', req.params.id).throwOnError()
  res.sendStatus(204)
})

api.use((_req, res) => res.sendStatus(404))
const handleError: express.ErrorRequestHandler = (error, _req, res, _next) => {
  console.error('Session API failed', error.code ?? error.name)
  res.sendStatus(500)
}
api.use(handleError)

if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true } })
  app.use(vite.middlewares)
} else {
  app.use(express.static('dist'))
}
const port = Number(process.env.PORT ?? (dev ? 5173 : 4173))
app.listen(port, 'localhost', () => console.log('DailyCube running at http://localhost:' + port))
