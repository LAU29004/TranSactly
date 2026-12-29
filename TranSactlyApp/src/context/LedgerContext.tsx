import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  ActivityIndicator,
  AppState,
  Pressable,
  Text,
  View,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { apiClient } from '../services/api/client'
import { logout } from '../services/auth/logout'
import { useTheme } from './ThemeContext'
import { Font } from '../theme'

export type Ledger = {
  mode: 'manual' | 'demo'
  revision: number
  categories: string[]
  today: string
  mailEnabled: boolean
}
export const finance = '/api/v1/finance'
type Value = { state: Ledger; refresh: () => Promise<void> }
const Context = createContext<Value | null>(null)
export const useLedger = () => useContext(Context)!

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme()
  const nav = useNavigation<any>()
  const [state, setState] = useState<Ledger>()
  const [failed, setFailed] = useState(false)
  const request = useRef(0)
  const refresh = useCallback(async () => {
    const id = ++request.current
    try {
      const { data } = await apiClient.get<Ledger>(finance, {
        headers: { 'X-Ledger-Mode': null },
      })
      if (request.current !== id) return
      apiClient.defaults.headers.common['X-Ledger-Mode'] = data.mode
      setState(prev =>
        prev?.mode === data.mode &&
        prev.revision === data.revision &&
        prev.today === data.today &&
        prev.mailEnabled === data.mailEnabled
          ? prev
          : data,
      )
      setFailed(false)
    } catch {
      if (request.current === id) setFailed(true)
    }
  }, [])
  useEffect(() => {
    refresh()
    const sub = AppState.addEventListener('change', value => {
      if (value === 'active') refresh()
    })
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh()
    }, 30000)
    return () => {
      request.current++
      delete apiClient.defaults.headers.common['X-Ledger-Mode']
      sub.remove()
      clearInterval(timer)
    }
  }, [refresh])
  if (!state)
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.bg,
          padding: 24,
          gap: 16,
        }}
      >
        {!failed ? (
          <ActivityIndicator color={theme.gold} />
        ) : (
          <>
            <Text style={[Font.bodyL, { color: theme.textPrimary }]}>
              We couldn’t sync your account.
            </Text>
            <Pressable onPress={refresh}>
              <Text style={{ padding: 14, color: theme.gold }}>Retry sync</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                await logout()
                nav.replace('Login')
              }}
            >
              <Text style={{ padding: 14, color: theme.textSecondary }}>
                Sign out
              </Text>
            </Pressable>
          </>
        )}
      </View>
    )
  return (
    <Context.Provider value={{ state, refresh }} key={state.mode}>
      {failed && (
        <Pressable
          style={{
            backgroundColor: theme.bgCard,
            paddingTop: 32,
            paddingBottom: 8,
          }}
          onPress={refresh}
        >
          <Text style={{ color: theme.danger, textAlign: 'center' }}>
            Data may be outdated. Tap to retry sync.
          </Text>
        </Pressable>
      )}
      {children}
    </Context.Provider>
  )
}
