import React, { useState, useCallback, useEffect, useRef } from 'react'
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTheme } from '../context/ThemeContext'
import { finance, useLedger } from '../context/LedgerContext'
import { apiClient } from '../services/api/client'
import { Font } from '../theme'

type Allocation = { category: string; limit: number }
type Summary = {
  budget: {
    id: string
    name: string
    totalAmount: number
    emailAlerts: boolean
    startDate: string
    endDate: string
  }
  totalSpent: number
  remaining: number
  percentUsed: number
  categories: (Allocation & { spent: number })[]
}
type Entry = {
  id: number
  date: string
  merchant: string
  category: string
  amount: number
  type: string
}
const rupees = (value: number) =>
  '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 })
const valid = (n: string) => /^\d+(\.\d{1,2})?$/.test(n) && Number(n) > 0
const datePattern = /^\d{4}-\d{2}-\d{2}$/

export default function MoneyScreen() {
  const { theme: t } = useTheme()
  const { state, refresh } = useLedger()
  const demo = state.mode === 'demo'
  const [summaries, setSummaries] = useState<Summary[]>([])
  const [entries, setEntries] = useState<Entry[]>([])
  const [form, show] = useState<'income' | 'expense' | 'budget' | null>(null)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [start, setStart] = useState(state.today)
  const [end, setEnd] = useState('')
  const [category, setCategory] = useState(state.categories[0])
  const [limits, setLimits] = useState<Allocation[]>([])
  const [alerts, setAlerts] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const seq = useRef(0)
  const budgetURL = finance + '/budgets'
  const params = { mode: state.mode }
  const load = useCallback(async () => {
    const id = ++seq.current
    setLoading(true)
    try {
      const [budgets, rows] = await Promise.all([
        apiClient.get<{ summaries: Summary[] }>(finance + '/budgets', {
          params: { mode: state.mode },
        }),
        state.mode === 'manual'
          ? apiClient.get<Entry[]>(finance + '/entries')
          : Promise.resolve({ data: [] }),
      ])
      if (id === seq.current) {
        setSummaries(budgets.data.summaries)
        setEntries(rows.data)
        setError('')
      }
    } catch {
      if (id === seq.current)
        setError('Could not load your data. Pull down to retry.')
    } finally {
      if (id === seq.current) setLoading(false)
    }
  }, [state.mode])
  useEffect(() => {
    load()
    return () => {
      seq.current++
    }
  }, [load, state.revision, state.today])
  function open(next: typeof form) {
    show(next)
    setName('')
    setAmount('')
    setStart(state.today)
    setEnd('')
    setCategory(state.categories[0])
    setLimits([])
    setAlerts(false)
    setError('')
  }
  async function change(task: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    try {
      await task()
      open(null)
      await refresh()
    } catch {
      setError(
        'Could not save. Check dates, amounts and your connection, then try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  function save() {
    if (!name.trim() || !datePattern.test(start))
      return setError('Enter a name and a date in YYYY-MM-DD format.')
    if (form === 'budget') {
      const categories = amount
        ? limits.concat({ category, limit: Number(amount) })
        : limits
      if (
        (amount && !valid(amount)) ||
        !categories.length ||
        new Set(categories.map(c => c.category)).size !== categories.length
      )
        return setError(
          'Use a positive limit and a different category for each row.',
        )
      if (!datePattern.test(end) || end < start)
        return setError('Choose an end date on or after the start.')
      return change(() =>
        apiClient.post(
          budgetURL,
          {
            name,
            startDate: start,
            endDate: end,
            categories,
            emailAlerts: alerts,
          },
          { params },
        ),
      )
    }
    if (!valid(amount) || start > state.today)
      return setError('Enter a positive amount and a date no later than today.')
    return change(() =>
      apiClient.post(finance + '/transactions', {
        merchant: name,
        amount,
        date: start,
        type: form === 'income' ? 'credit' : 'debit',
        category: form === 'income' ? 'Income' : category,
      }),
    )
  }
  const text = { color: t.textPrimary }
  const muted = { color: t.textSecondary }
  const card = [s.card, { backgroundColor: t.bgCard, borderColor: t.border }]
  function button(label: string, action: () => void, primary = false) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={action}
        style={({ pressed }) => [
          s.button,
          {
            backgroundColor: primary ? t.gold : t.bgElevated,
            opacity: pressed || busy ? 0.65 : 1,
          },
        ]}
      >
        <Text
          style={[
            Font.labelL,
            { color: primary ? t.textInverse : t.textPrimary },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    )
  }
  function field(
    label: string,
    value: string,
    set: (v: string) => void,
    numeric = false,
  ) {
    return (
      <View style={s.group}>
        <Text style={[Font.bodyS, muted]}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={set}
          maxLength={numeric ? 13 : 64}
          keyboardType={numeric ? 'decimal-pad' : 'default'}
          style={[
            s.input,
            text,
            { backgroundColor: t.bgInput, borderColor: t.border },
          ]}
        />
      </View>
    )
  }
  function confirm(label: string, task: () => Promise<unknown>) {
    Alert.alert('Delete ' + label + '?', 'This removes it from both devices.', [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => change(task) },
    ])
  }
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: t.bg }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.page}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => {
              refresh()
              load()
            }}
          />
        }
      >
        <Text style={[Font.displayL, text]}>Money</Text>
        <View style={card}>
          <Text style={[Font.displayS, { color: t.gold }]}>
            {demo ? 'Demo mode' : 'Manual mode'}
          </Text>
          <Text style={[Font.bodyM, muted]}>
            {demo
              ? 'Explore simulated activity, updated daily.'
              : 'Record your income and expenses.'}{' '}
            Each mode has separate data. Switching changes both devices.
          </Text>
          {button(demo ? 'Switch to Manual' : 'Switch to Demo', () =>
            change(() =>
              apiClient.put(finance + '/mode', {
                mode: demo ? 'manual' : 'demo',
              }),
            ),
          )}
        </View>
        {!form ? (
          <View style={s.row}>
            {!demo && button('Expense', () => open('expense'))}
            {!demo && button('Income', () => open('income'))}
            {button('New budget', () => open('budget'), true)}
          </View>
        ) : (
          <View style={card}>
            <Text style={[Font.displayS, text]}>New {form}</Text>
            {field(
              form === 'budget'
                ? 'Budget name'
                : form === 'income'
                ? 'Income source'
                : 'Merchant',
              name,
              setName,
            )}
            {field(
              form === 'budget' ? 'Start · YYYY-MM-DD' : 'Date · YYYY-MM-DD',
              start,
              setStart,
            )}
            {form === 'budget' && field('End · YYYY-MM-DD', end, setEnd)}
            {limits.map(c => (
              <View key={c.category} style={s.row}>
                <Text style={text}>
                  {c.category} · {rupees(c.limit)}
                </Text>
                {button('Remove', () => setLimits(limits.filter(v => v !== c)))}
              </View>
            ))}
            {form !== 'income' && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, alignItems: 'center' }}
              >
                {state.categories.map(c => (
                  <View key={c}>
                    {button(c, () => setCategory(c), category === c)}
                  </View>
                ))}
              </ScrollView>
            )}
            {field(
              form === 'budget' ? 'Category limit (₹)' : 'Amount (₹)',
              amount,
              setAmount,
              true,
            )}
            {form === 'budget' && (
              <>
                {button('Add category', () => {
                  if (
                    !valid(amount) ||
                    limits.some(c => c.category === category)
                  )
                    return setError(
                      'Enter a positive limit for a new category.',
                    )
                  setLimits([...limits, { category, limit: Number(amount) }])
                  setAmount('')
                  setError('')
                  setCategory(
                    state.categories.find(
                      v =>
                        v !== category && !limits.some(c => c.category === v),
                    ) || category,
                  )
                })}
                <View style={s.row}>
                  <Text style={text}>Email reminders</Text>
                  <Switch value={alerts} onValueChange={setAlerts} />
                </View>
              </>
            )}
            <View style={s.row}>
              {button('Cancel', () => open(null))}
              {button('Save ' + form, save, true)}
            </View>
          </View>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: t.danger }}>
            {error}
          </Text>
        )}
        <Text style={[Font.displayM, text]}>Budgets</Text>
        <Text style={[Font.bodyS, muted]}>
          Reminders include the amount remaining and the deadline. Only the
          active mode sends email.{' '}
          {!state.mailEnabled ? 'Email delivery is not configured yet.' : ''}
        </Text>
        {!summaries.length && !loading && (
          <Text style={muted}>Set a category limit to start tracking.</Text>
        )}
        {summaries.map(
          ({ budget: b, totalSpent, remaining, percentUsed, categories }) => (
            <View key={b.id} style={card}>
              <Text style={[Font.displayS, text]}>{b.name}</Text>
              <Text style={[Font.bodyS, muted]}>
                {b.startDate} – {b.endDate}
              </Text>
              <Text
                style={[
                  Font.displayM,
                  { color: remaining < 0 ? t.debit : t.credit },
                ]}
              >
                {rupees(Math.abs(remaining))}{' '}
                {remaining < 0 ? 'over budget' : 'remaining'}
              </Text>
              <View
                style={{
                  backgroundColor: t.border,
                  height: 6,
                  borderRadius: 3,
                }}
              >
                <View
                  style={{
                    width: (Math.min(100, percentUsed) + '%') as `${number}%`,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: remaining < 0 ? t.debit : t.gold,
                  }}
                />
              </View>
              <Text style={muted}>
                {rupees(totalSpent)} of {rupees(b.totalAmount)} spent
              </Text>
              {categories.map(c => (
                <Text key={c.category} style={text}>
                  {c.category} · {rupees(c.spent)} / {rupees(c.limit)}
                </Text>
              ))}
              <View style={s.row}>
                <Text style={text}>Email reminders</Text>
                <Switch
                  disabled={busy}
                  value={b.emailAlerts}
                  onValueChange={emailAlerts =>
                    change(() =>
                      apiClient.patch(
                        budgetURL + '/' + b.id,
                        { emailAlerts },
                        { params },
                      ),
                    )
                  }
                />
              </View>
              {button('Delete budget', () =>
                confirm('budget', () =>
                  apiClient.delete(budgetURL + '/' + b.id, { params }),
                ),
              )}
            </View>
          ),
        )}
        {!demo && <Text style={[Font.displayM, text]}>Manual entries</Text>}
        {entries.map(e => (
          <View key={e.id} style={card}>
            <Text style={[Font.displayS, text]}>
              {e.merchant} · {e.type === 'credit' ? '+' : '−'}
              {rupees(e.amount)}
            </Text>
            <Text style={muted}>
              {e.date} · {e.category}
            </Text>
            {button('Delete entry', () =>
              confirm('entry', () =>
                apiClient.delete(finance + '/transactions/' + e.id),
              ),
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}
const s = StyleSheet.create({
  page: { padding: 18, gap: 16, paddingBottom: 42 },
  card: { padding: 18, gap: 12, borderRadius: 22, borderWidth: 1 },
  group: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 16,
    minHeight: 48,
  },
  button: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
