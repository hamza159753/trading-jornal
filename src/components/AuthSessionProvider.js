'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabaseClient } from '@/lib/supabaseClient'

const AuthContext = createContext(null)

async function syncSessionCookies(session) {
  await fetch('/api/auth/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      accessToken: session?.access_token ?? null,
      refreshToken: session?.refresh_token ?? null,
    }),
  })
}

export default function AuthSessionProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    supabaseClient.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session ?? null)
      await syncSessionCookies(data.session ?? null)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession ?? null)
      await syncSessionCookies(nextSession ?? null)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async ({ email, password }) => {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password })
    if (!error) {
      await syncSessionCookies(data.session ?? null)
      setSession(data.session ?? null)
    }
    return { data, error }
  }, [])

  const signUp = useCallback(async ({ displayName, email, password }) => {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName,
          language: 'nl',
          currency: 'EUR',
          preferred_currency: 'EUR',
        },
      },
    })

    if (!error && data.session) {
      await syncSessionCookies(data.session)
      setSession(data.session)
    }

    return { data, error }
  }, [])

  const signOut = useCallback(async () => {
    await supabaseClient.auth.signOut()
    setSession(null)
    await fetch('/api/auth/logout', { method: 'POST' })
  }, [])

  const value = useMemo(
    () => ({
      loading,
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.user),
      signIn,
      signUp,
      signOut,
    }),
    [loading, session, signIn, signOut, signUp]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthSessionProvider')
  }
  return context
}
