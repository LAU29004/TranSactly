'use client'
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
  FormEvent,
} from 'react'
import { useRouter, usePathname } from 'next/navigation'
import api from '@/services/Api.client'
import { Ledger, setLedger } from '@/services/budgetService'
import { accountId } from '@/utils/auth'
import type { Budget } from '@/types/Api.types'
import styles from './styles/Ledger.module.css'

type Controls = { state: Ledger; refresh: () => Promise<void> }
const Finance = createContext<Controls | null>(null)
export function useLedger() {
  return useContext(Finance)!
}

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [state, update] = useState<Ledger>()
  const [failed, fail] = useState(false)
  const seq = useRef(0)
  const router = useRouter()
  const assistant = usePathname() === '/dashboard/assistant'
  const refresh = useCallback(async () => {
    if (!localStorage.getItem('auth_token')) {
      router.replace('/login')
      return
    }
    const id = ++seq.current
    try {
      const { data } = await api.get<Ledger>('/finance', {
        headers: { 'X-Ledger-Mode': null },
      })
      if (id !== seq.current) return
      setLedger(data)
      update((prev) =>
        prev?.revision === data.revision &&
        prev.today === data.today &&
        prev.mode === data.mode &&
        prev.mailEnabled === data.mailEnabled
          ? prev
          : data
      )
      fail(false)
    } catch {
      if (id === seq.current) fail(true)
    }
  }, [router])
  useEffect(() => {
    refresh()
    const check = () => {
      if (
        !document.hidden &&
        !document.querySelector('dialog[open], [role=dialog]')
      )
        refresh()
    }
    const timer = setInterval(check, 30000)
    window.addEventListener('focus', check)
    return () => {
      seq.current++
      clearInterval(timer)
      window.removeEventListener('focus', check)
      setLedger()
    }
  }, [refresh])
  if (!state)
    return (
      <div className={styles.wait}>
        {failed ? (
          <button className="action" onClick={refresh}>
            Sync failed. Retry
          </button>
        ) : (
          'Opening your account…'
        )}
      </div>
    )
  return (
    <Finance.Provider value={{ state, refresh }}>
      {failed && (
        <button className={styles.retry} onClick={refresh}>
          Data may be outdated. Retry sync
        </button>
      )}
      <div className={styles.contents} key={assistant ? state.mode : state.mode + state.revision}>
        {children}
      </div>
    </Finance.Provider>
  )
}

type Entry = {
  id: number
  merchant: string
  type: string
  amount: number
  date: string
}
export function LedgerBar({ budgets = false }: { budgets?: boolean }) {
  const { state, refresh } = useLedger()
  const [income, setIncome] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [rows, setRows] = useState<Entry[]>([])
  const modal = useRef<HTMLDialogElement>(null)
  const demo = state.mode === 'demo'
  const [legacy, setLegacy] = useState<Budget[]>([])
  useEffect(() => {
    if (demo || !budgets) return
    try {
      const key = 'centfluence_budgets:' + accountId()
      const rows = JSON.parse(localStorage.getItem(key) || '[]')
      if (Array.isArray(rows))
        setLegacy(rows.filter(b => /^b[0-9]{13}$/.test(b?.id) && !localStorage.getItem(key + ':imported:' + b.id)))
    } catch { setLegacy([]) }
  }, [demo, budgets])
  async function importLocal() {
    const key = 'centfluence_budgets:' + accountId()
    const batch = legacy.slice(0, 100)
    await api.post('/finance/budgets/import', batch.map(({id,name,startDate,endDate,categories}) =>
      ({id,name,startDate,endDate,categories: categories.map(({category,limit}) => ({category,limit}))})))
    for (const b of batch) localStorage.setItem(key + ':imported:' + b.id, '1')
    setLegacy(legacy.slice(batch.length))
  }
  async function run(task: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await task()
      modal.current?.close()
      await refresh()
    } catch {
      setError(
        'Could not save. Check the values and refresh if your mode changed.'
      )
    } finally {
      setBusy(false)
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.currentTarget))
    run(() =>
      api.post('/finance/transactions', {
        ...values,
        type: income ? 'credit' : 'debit',
        category: income ? 'Income' : values.category,
      })
    )
  }
  async function open() {
    setError('')
    setRows([])
    modal.current?.showModal()
    try {
      setRows((await api.get<Entry[]>('/finance/entries')).data)
    } catch {
      setError('Could not load previous entries.')
    }
  }
  return (
    <section className={styles.wrap}>
      <div className={styles.bar}>
        <div>
          <strong>{demo ? 'Demo mode' : 'Manual mode'}</strong>
          <p>
            {demo
              ? 'Simulated transactions · Updated daily'
              : 'Your own transactions'}{' '}
            · Synced across devices
          </p>
        </div>
        <div className={styles.actions}>
          {!demo && (
            <button className="action primary" disabled={busy} onClick={open}>
              Add transaction
            </button>
          )}
          <button
            className="action"
            disabled={busy}
            onClick={() =>
              run(() =>
                api.put('/finance/mode', { mode: demo ? 'manual' : 'demo' })
              )
            }
          >
            Switch to {demo ? 'Manual' : 'Demo'}
          </button>
        </div>
      </div>
      {!demo && budgets && legacy.length > 0 && (
        <button className="action" disabled={busy} onClick={()=>run(importLocal)}>
          Import browser budgets ({Math.min(legacy.length,100)}) with reminders off
        </button>
      )}
      {budgets && (
        <p>
          Reminders apply to the active mode only.{' '}
          {!state.mailEnabled && 'Email delivery is not configured yet.'}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <dialog
        className={styles.sheet}
        ref={modal}
        aria-label="Manual transactions"
      >
        <form onSubmit={submit}>
          <div className={styles.bar}>
            <h2>Add transaction</h2>
            <button
              type="button"
              className="action"
              onClick={() => modal.current?.close()}
            >
              Close
            </button>
          </div>
          <label>
            Type
            <select
              value={income ? 'credit' : 'debit'}
              onChange={(e) => setIncome(e.target.value === 'credit')}
            >
              <option value="debit">Expense</option>
              <option value="credit">Income</option>
            </select>
          </label>
          <label>
            {income ? 'Source' : 'Merchant'}
            <input name="merchant" maxLength={64} required pattern=".*\S.*" />
          </label>
          <label>
            Amount (₹)
            <input
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              max="9999999999.99"
              required
            />
          </label>
          {!income && (
            <label>
              Category
              <select name="category">
                {state.categories.map((cat) => (
                  <option key={cat}>{cat}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Date
            <input
              type="date"
              name="date"
              defaultValue={state.today}
              max={state.today}
              required
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="action primary" disabled={busy}>
            Save transaction
          </button>
        </form>
        {rows.length > 0 && <h3>Manual entries</h3>}
        {rows.map((row) => (
          <div key={row.id} className={styles.entry}>
            <div>
              {row.merchant} · {row.type === 'debit' ? '−' : '+'}₹
              {row.amount.toLocaleString('en-IN')}
              <p>{row.date}</p>
            </div>
            <button
              disabled={busy}
              className="action"
              onClick={() => {
                if (confirm('Delete this entry?'))
                  run(() => api.delete('/finance/transactions/' + row.id))
              }}
            >
              Delete
            </button>
          </div>
        ))}
      </dialog>
    </section>
  )
}
