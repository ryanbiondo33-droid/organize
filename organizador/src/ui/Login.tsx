import { useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

type Status = 'idle' | 'sending' | 'sent' | 'error'

export function Login({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<Status>('idle')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setStatus('sending')
    try {
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: location.origin + import.meta.env.BASE_URL },
      })
      setStatus(error ? 'error' : 'sent')
    } catch {
      setStatus('error')
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <label className="login-label" htmlFor="login-email">
        Seu e-mail
      </label>
      <input
        id="login-email"
        className="login-input"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button className="login-button" type="submit" disabled={status === 'sending'}>
        Enviar link de acesso
      </button>
      {status === 'sent' && (
        <p className="login-msg" role="status">
          Confira seu e-mail. O link abre o organizador já conectado.
        </p>
      )}
      {status === 'error' && (
        <p className="login-msg login-error" role="alert">
          Não foi possível enviar o link. Confira o e-mail e tente de novo.
        </p>
      )}
    </form>
  )
}
