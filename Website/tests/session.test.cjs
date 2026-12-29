const test = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

function browser() {
  const storage = new Map([['centfluence_budgets', '[{"id":"legacy"}]']])
  const localStorage = {
    setItem: (k,v) => storage.set(k,v), getItem: k => storage.get(k) ?? null,
    removeItem: k => storage.delete(k),
  }
  function login(id) {
    storage.set('user_id', id)
    storage.set('auth_token', 'synthetic')
    storage.set('refresh_token', 'fixture')
  }
  const server = new Map()
  function page() {
    const events = {}
    const window = { addEventListener: (name, cb) => events[name] = cb, location: { replace() {} } }
    const env = { NODE_ENV: 'production', NEXT_PUBLIC_API_BASE_URL: 'https://example.invalid' }
    const imports = {}
    function load(file) {
      const input = fs.readFileSync(path.join(__dirname, '../src', file + '.ts'), 'utf8')
      const js = ts.transpileModule(input, { compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022
      }}).outputText
      const exports = {}
      vm.runInNewContext(js, { exports, localStorage, window, URL, process: {env},
        document: {documentElement:{style:{}}}, require: name => imports[name] })
      return exports
    }
    const auth = load('utils/auth')
    imports['../utils/auth'] = imports['@/utils/auth'] = auth
    imports['./dashboardService'] = {dashboardService: { getTransactions: async () => [] }}
    const handlers = {}
    const axios = {
      create: () => ({interceptors: {
        request: {use: f => handlers.request = f},
        response: {use: (ok, fail) => handlers.fail = fail},
      }}),
      post: async () => { handlers.calls++; throw Error('denied') },
    }
    imports.axios = {default: axios}
    imports['./Api.client'] = {default: {
      defaults: {headers:{common:{}}},
      post: async (url, data) => {
        assert.equal(url, '/finance/budgets?mode=manual')
        server.set(auth.accountId(), [data])
        return {data}
      },
      get: async () => ({data:{budgets:server.get(auth.accountId()) || []}})
    }}
    const service = load('services/budgetService')
    service.setLedger({mode:'manual'})
    return {auth, events, handlers, env, api: load('services/Api.client'),
      budgets: service.budgetService}
  }
  return {login, page, storage}
}

test('logout, switch and restore preserve separate budgets and quarantine legacy data', async () => {
  const b = browser()
  b.login('1')
  const a = b.page()
  await a.budgets.createBudget({name:'private', categories:[], totalAmount:10})
  a.auth.auth.logout()
  assert.equal(b.storage.has('auth_token'), false)
  b.login('2')
  await assert.rejects(a.budgets.createBudget({name:'stale'}))
  const second = b.page()
  assert.equal((await second.budgets.getBudgets()).budgets.length, 0)
  assert.ok(b.storage.get('centfluence_budgets').includes('legacy'))
  b.login('1')
  second.events.storage({key:'user_id'})
  assert.throws(second.auth.accountId)
  assert.equal((await b.page().budgets.getBudgets()).budgets[0].name, 'private')
})

test('production rejects HTTP and development requires explicit loopback', () => {
  const b = browser()
  b.login('1')
  const {env,api} = b.page()
  assert.equal(api.apiRoot(), 'https://example.invalid/api/v1')
  env.NEXT_PUBLIC_API_BASE_URL = 'http://localhost:8000'
  assert.throws(api.apiRoot)
  env.NODE_ENV = 'development'
  assert.equal(api.apiRoot(), 'http://localhost:8000/api/v1')
  env.NEXT_PUBLIC_API_BASE_URL = 'http://example.invalid'
  assert.throws(api.apiRoot)
})

test('refresh denial ends the session with one refresh request', async () => {
  const b = browser()
  b.login('1')
  const { handlers } = b.page()
  handlers.calls = 0
  const err = {response:{status:401},config:{}}
  await assert.rejects(handlers.fail(err))
  await assert.rejects(handlers.fail(err))
  assert.equal(handlers.calls,1)
  assert.equal(b.storage.has('auth_token'), false)
})
