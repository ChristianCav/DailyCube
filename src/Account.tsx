import { useState, type FormEvent } from 'react'
import { auth } from './sessions'

export function Account({ email }: { email?: string }) {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (!auth) return <p>Sign-in requires Supabase setup. Guest sessions are saved in this browser.</p>

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!auth) return
    const data = new FormData(event.currentTarget)
    const credentials = { email: String(data.get('email')).trim(), password: String(data.get('password')) }
    setBusy(true)
    setMessage('')
    try {
      if (email) {
        const { error } = await auth.signOut({ scope: 'local' })
        if (error) throw error
      } else {
        const { error, data } = register ? await auth.signUp(credentials) : await auth.signInWithPassword(credentials)
        if (error) throw error
        if (!data.session) setMessage('Check your email to confirm your account, then sign in.')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <form onSubmit={submit}>
    {email ? <p>Signed in as {email}</p> : <>
      <p>Sign in to sync sessions across devices. Guest solves stay in this browser.</p>
      <label>Email<input type="email" name="email" autoComplete="email" required/></label>
      <label>Password<input type="password" name="password" minLength={6}
        autoComplete={register ? 'new-password' : 'current-password'} required/></label>
    </>}
    {message && <p role="status">{message}</p>}
    <button className="primary" disabled={busy}>{email ? 'Sign out' : register ? 'Create account' : 'Sign in'}</button>
    {!email && <button type="button" disabled={busy} onClick={() => {
      setRegister(!register)
      setMessage('')
    }}>{register ? 'Already registered? Sign in' : 'Create an account'}</button>}
  </form>
}
