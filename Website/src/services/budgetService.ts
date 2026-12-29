import api from './Api.client'
import { onSessionEnd } from '@/utils/auth'
import type {
  Budget,
  BudgetSummary,
  BudgetsResponse,
  CreateBudgetPayload,
} from '@/types/Api.types'

export interface Ledger {
  mode: 'demo' | 'manual'
  revision: number
  today: string
  categories: string[]
  mailEnabled: boolean
}

let ledger: Ledger | undefined
export function setLedger(value?: Ledger) {
  ledger = value
  if (value) api.defaults.headers.common['X-Ledger-Mode'] = value.mode
  else delete api.defaults.headers.common['X-Ledger-Mode']
}
onSessionEnd(() => setLedger())

function current() {
  if (!ledger) throw new Error('Workspace is not ready')
  return ledger
}

function route(suffix = '') {
  return '/finance/budgets' + suffix + '?mode=' + current().mode
}

type Snapshot = BudgetsResponse & { summaries: BudgetSummary[] }

export const budgetService = {
  async getCategories() {
    return current().categories
  },
  async getBudgets() {
    return (await api.get<Snapshot>(route())).data
  },
  async createBudget(payload: CreateBudgetPayload) {
    return (await api.post<Budget>(route(), payload)).data
  },
  async deleteBudget(id: string) {
    await api.delete(route('/' + encodeURIComponent(id)))
  },
  async setAlerts(id: string, emailAlerts: boolean) {
    await api.patch(route('/' + encodeURIComponent(id)), { emailAlerts })
  },
  async getBudgetSummary(id: string) {
    const item = (await budgetService.getBudgets()).summaries.find(
      (s) => s.budget.id === id
    )
    if (!item) throw new Error('Budget not found')
    return item
  },
}
