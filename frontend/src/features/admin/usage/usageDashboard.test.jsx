// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../../shared/api/httpClient.js'
import AgentUsagePage from '../agentPlatform/AgentUsagePage.jsx'
import AdminStudioLayout from '../agentPlatform/AdminStudioLayout.jsx'
import { emptyUsageFixture, usageFixture } from './usageFixture.js'
import { initialFilters, sanitizeCsvCell, buildUsageCsv, usageRequest, usageUrl } from './usageDashboard.js'
import { readFileSync } from 'node:fs'
import { executionCost } from './usageFormat.js'

vi.mock('../../../shared/api/httpClient.js', () => ({ apiRequest: vi.fn(), getAccountGeneration: () => 0 }))

function regionsFixture(overrides = [], enterpriseUsage = [
  {
    enterpriseId: 11,
    enterpriseName: 'TechCorp VN',
    regionKey: 'HR_FIT_EVALUATION',
    totalRequests: 14,
    aiRequests: 12,
    fallbackRequests: 2,
    totalTokens: 18500,
    estimatedCostUsd: 0.42,
  },
]) {
  return {
    range: '7d',
    enterpriseUsage,
    items: overrides.length ? overrides : [
      {
        regionKey: 'HR_FIT_EVALUATION',
        displayName: 'HR Candidate Fit & Feedback Evaluator',
        description: 'Evaluates candidate CVs and job experience submissions across 3 pillars.',
        provider: 'SYSTEM_DEFAULT',
        modelName: 'gemini-2.5-flash',
        baseUrl: '',
        enabled: true,
        hasApiKey: false,
        timeoutMs: 25000,
        managedBy: 'REGION_CONFIG',
        requests: 5,
        succeeded: 4,
        fallback: 1,
        failed: 0,
        avgLatencyMs: 320,
        lastUsedAt: '2026-12-11T04:00:00Z',
        updatedAt: '2026-12-11T04:00:00Z',
      },
      {
        regionKey: 'JOBI_AGENT',
        displayName: 'Jobi Agent Platform',
        description: 'Conversational career mentor and Admin Studio builder agents.',
        provider: 'SYSTEM_DEFAULT',
        modelName: 'Agent Config Managed',
        baseUrl: '',
        enabled: true,
        hasApiKey: true,
        timeoutMs: 30000,
        managedBy: 'AGENT_BUILDER',
        requests: 12,
        succeeded: 11,
        fallback: 0,
        failed: 1,
        avgLatencyMs: 410,
        lastUsedAt: '2026-12-11T04:10:00Z',
        updatedAt: '2026-12-11T04:10:00Z',
      },
    ],
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  apiRequest.mockImplementation(async url => {
    if (String(url).startsWith('/v2/admin/ai-regions')) return regionsFixture()
    return usageFixture()
  })
})
afterEach(cleanup)

function page(locale = 'en', shell = false) {
  return render(<I18nProvider initialLocale={locale}><MemoryRouter initialEntries={['/admin/usage']}>{shell ? <Routes><Route path="admin" element={<AdminStudioLayout />}><Route path="usage" element={<AgentUsagePage />} /><Route path="knowledge" element={<h1>Existing Knowledge Bases</h1>} /><Route path="agents" element={<h1>Existing AI Agents</h1>} /></Route></Routes> : <AgentUsagePage />}</MemoryRouter></I18nProvider>)
}
const loaded = () => screen.findByRole('heading', { name: 'Jobi Agent Execution Audit' })
const metric = name => screen.getByRole('heading', { name, exact: true }).parentElement
const usageCalls = () => apiRequest.mock.calls.filter(([path]) => String(path).startsWith('/v2/admin/agent-usage'))
const query = (index = -1) => new URL(usageCalls().at(index)[0], 'http://localhost').searchParams

it('loads once on entry with a bounded server request and a clear loading state', async () => {
  let deliver
  apiRequest.mockImplementation(url => {
    if (String(url).startsWith('/v2/admin/ai-regions')) return Promise.resolve(regionsFixture())
    return new Promise(resolve => { deliver = resolve })
  })
  page(); expect(screen.getByRole('status').textContent).toContain('Loading AI usage...')
  expect(query().get('limit')).toBe('20'); expect(screen.queryByRole('table')).toBeNull()
  await act(async () => deliver(usageFixture())); await loaded(); expect(usageCalls()).toHaveLength(1)
})

it('distinguishes empty from error and avoids a fake zero activity chart', async () => {
  apiRequest.mockImplementation(async url => (String(url).startsWith('/v2/admin/ai-regions') ? regionsFixture() : emptyUsageFixture()))
  page()
  await screen.findByRole('heading', { name: 'No AI usage records are available for this period.' })
  expect(screen.queryByRole('img', { name: /Request volume/ })).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('shows safe API error and Retry rather than presenting an empty dataset', async () => {
  let failOnce = true
  apiRequest.mockImplementation(async url => {
    if (String(url).startsWith('/v2/admin/ai-regions')) return regionsFixture()
    if (failOnce) { failOnce = false; throw new Error('PRIVATE_PROVIDER_ERROR') }
    return usageFixture()
  })
  page()
  expect((await screen.findByRole('alert')).textContent).toContain('AI usage data could not be loaded.')
  expect(screen.queryByText('PRIVATE_PROVIDER_ERROR')).toBeNull(); expect(screen.queryByText('No AI usage records are available for this period.')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Retry' })); await loaded(); expect(usageCalls()).toHaveLength(2)
})

it('renders server counts without deriving totals from paged execution rows and deduplicates KPI strips', async () => {
  page(); await loaded()
  expect(document.querySelector('.usage-kpis')).toBeNull()
  expect(screen.getByRole('region', { name: 'Platform-wide AI metrics (all 5 regions)' }).textContent).toContain('17')
  expect(within(screen.getByRole('table', { name: 'Agent Platform execution audit (UTC)' })).getAllByRole('row')).toHaveLength(3)
})

it('distinguishes failed and refused with separate counts and outcome proportion breakdown', async () => {
  page(); await loaded()
  const outcomeCard = metric('Outcome health')
  expect(within(outcomeCard).getByText('Succeeded')).toBeTruthy()
  expect(within(outcomeCard).getByText('Failed')).toBeTruthy()
  expect(within(outcomeCard).getByText('Refused')).toBeTruthy()
  expect(within(outcomeCard).getByText('Cancelled')).toBeTruthy()
  expect(within(outcomeCard).getByText('In progress')).toBeTruthy()
  const rows = within(screen.getByRole('table', { name: 'Agent Platform execution audit (UTC)' })).getAllByRole('row')
  expect(rows[1].textContent).toContain('Failed'); expect(rows[2].textContent).toContain('Refused')
})

it.each([['24h', '24h', 1], ['7d', '7d', 7], ['30d', '30d', 30], ['1Y', '1y', 365], ['All time', 'all', 3650]])('applies global preset %s (%s) to server ISO bounds and ai-regions', async (label, rangeParam, days) => {
  page(); await loaded()
  fireEvent.click(within(screen.getByRole('group', { name: 'Global reporting window' })).getByRole('button', { name: label }))
  await loaded()
  expect((Date.parse(query().get('to')) - Date.parse(query().get('from'))) / 86400000).toBe(days)
  expect(apiRequest).toHaveBeenCalledWith(`/v2/admin/ai-regions?range=${rangeParam}`, expect.anything())
})

it.each([['Agent', 'agent-a', 'agent'], ['Provider', 'gemini', 'provider'], ['Model', 'openai/synthetic', 'model'], ['Outcome', 'REFUSED', 'outcome']])('sends %s filtering to the server only after Apply', async (label, value, key) => {
  page(); await loaded(); fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } })
  expect(usageCalls()).toHaveLength(1); expect(screen.getByText('Apply filters to update results.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' })); await loaded(); expect(query().get(key)).toBe(value)
})

it('clears an incompatible model when provider changes', async () => {
  page(); await loaded(); fireEvent.change(screen.getByLabelText('Model', { exact: true }), { target: { value: 'openai/synthetic' } })
  fireEvent.change(screen.getByLabelText('Provider', { exact: true }), { target: { value: 'gemini' } })
  expect(screen.getByLabelText('Model', { exact: true }).value).toBe('')
  expect(within(screen.getByLabelText('Model', { exact: true })).queryByText('openai/synthetic')).toBeNull()
})

it('renders stacked status chart without View trend values toggle and shows interactive bucket breakdown', async () => {
  page(); await loaded()
  expect(screen.queryByText('View trend values')).toBeNull()
  const chart = screen.getByRole('img', { name: 'Request volume stacked bar chart' })
  expect(chart.children).toHaveLength(2)
  fireEvent.focus(chart.children[0])
  expect(document.querySelector('.usage-trend-tooltip').textContent).toContain('Total: 3')
  expect(chart.querySelector('.usage-seg--succeeded')).toBeTruthy()
  expect(chart.querySelector('.usage-seg--refused')).toBeTruthy()
  expect(chart.querySelector('.usage-seg--failed')).toBeTruthy()
})

it('shows tools without arguments, prompt fingerprint and safe historical/KB identity', async () => {
  page(); await loaded(); const table = screen.getByRole('table', { name: 'Agent Platform execution audit (UTC)' }); expect(table.textContent).toContain('Career guide')
  expect(table.textContent).toContain('Knowledge Base test'); expect(table.textContent).toContain('kb.search · simulation.explore')
  fireEvent.click(within(table).getAllByText('Details')[0]); expect(within(table).getByText('safe-prompt-fingerprint')).toBeTruthy()
  expect(within(table).getByText('PROVIDER_UNAVAILABLE')).toBeTruthy()
})

it('keeps the same interval while using bounded next/previous cursors and resets on Apply', async () => {
  let firstCall = true
  apiRequest.mockImplementation(async url => {
    if (String(url).startsWith('/v2/admin/ai-regions')) return regionsFixture()
    if (firstCall) { firstCall = false; return usageFixture({ nextCursor: 'cursor-a' }) }
    return usageFixture()
  })
  page(); await loaded(); const first = query(); expect(screen.getByRole('button', { name: 'Previous page' }).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Next page' })); await loaded()
  expect(query().get('cursor')).toBe('cursor-a'); expect(query().get('from')).toBe(first.get('from')); expect(query().get('to')).toBe(first.get('to'))
  fireEvent.click(screen.getByRole('button', { name: 'Previous page' })); await loaded(); expect(query().has('cursor')).toBe(false)
  fireEvent.change(screen.getByLabelText('Outcome'), { target: { value: 'FAILED' } }); fireEvent.click(screen.getByRole('button', { name: 'Apply filters' })); await loaded()
  expect(query().has('cursor')).toBe(false); expect(screen.getByRole('button', { name: 'Previous page' }).disabled).toBe(true)
})

it('does not convert unavailable metrics to zero', async () => {
  const data = usageFixture(); data.summary.recordedEstimatedCostUsd = null; data.summary.averageLatencyMs = null
  data.executions[0].latencyMs = null
  apiRequest.mockImplementation(async url => (String(url).startsWith('/v2/admin/ai-regions') ? regionsFixture({ estimatedCostUsd: null, avgLatencyMs: null }) : data))
  page(); await loaded()
  expect(screen.getAllByText('Not available').length).toBeGreaterThanOrEqual(2)
  expect(screen.queryByText('$0.00')).toBeNull()
})

it('does not render private fields accidentally added to an API object', async () => {
  const data = usageFixture(); Object.assign(data.executions[0], { inputSnapshot: { query: 'PRIVATE_STUDENT_TEXT' }, outputSnapshot: { text: 'PRIVATE_REASONING' }, pricingSnapshot: { key: 'PRIVATE_KEY' }, initiatedByUserId: 'PRIVATE_STUDENT_ID', promptTemplate: 'PRIVATE_PROMPT', toolStepsAndSources: [{ arguments: 'PRIVATE_ARGUMENTS' }] })
  data.executions[0].failureCategory = 'PRIVATE_FAILURE'; data.executions[0].tools.push('PRIVATE_TOOL')
  apiRequest.mockImplementation(async url => (String(url).startsWith('/v2/admin/ai-regions') ? regionsFixture() : data))
  const view = page(); await loaded(); expect(view.container.textContent).not.toContain('PRIVATE_')
})

it('uses full-width layout CSS, stacked chart styling, and A4 print stylesheet without global resets', async () => {
  const view = page(); await loaded(); expect(view.container.querySelector('.ai-usage .usage-platform-kpis').children).toHaveLength(5)
  expect(view.container.querySelector('td[data-label="Latency"]')).toBeTruthy()
  const css = readFileSync('src/features/admin/usage/usageDashboard.css', 'utf8')
  expect(css).toContain('max-width: none')
  expect(css).toContain('width: 100%')
  expect(css).toContain('@media(max-width:760px)'); expect(css).toContain('content:attr(data-label)')
  expect(css).toContain('@media print'); expect(css).toContain('A4 portrait')
  expect(css).not.toMatch(/^\s*(body|button|input|table)\s*[{,]/m)
})

it.each([['Knowledge Bases', 'Existing Knowledge Bases', '/admin/knowledge'], ['AI Agents', 'Existing AI Agents', '/admin/agents']])('retains the Admin Studio sibling %s route and active Usage navigation', async (label, heading, href) => {
  page('en', true); await loaded(); const nav = screen.getByRole('navigation', { name: 'Admin Studio navigation' })
  expect(within(nav).getByRole('link', { name: 'AI Usage' }).getAttribute('aria-current')).toBe('page')
  expect(within(nav).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/admin/knowledge', '/admin/agents', '/admin/usage'])
  expect(within(nav).getByRole('link', { name: label }).getAttribute('href')).toBe(href)
  fireEvent.click(within(nav).getByRole('link', { name: label })); await screen.findByRole('heading', { name: heading })
})

it('ignores stale responses after filters change or the page unmounts', async () => {
  let deliver
  let call = 0
  apiRequest.mockImplementation(url => {
    if (String(url).startsWith('/v2/admin/ai-regions')) return Promise.resolve(regionsFixture())
    call++
    if (call === 1) return new Promise(resolve => { deliver = resolve })
    return Promise.resolve(emptyUsageFixture())
  })
  const view = page()
  fireEvent.click(within(screen.getByRole('group', { name: 'Global reporting window' })).getByRole('button', { name: '24h' }))
  await screen.findByText('No AI usage records are available for this period.')
  await act(async () => deliver(usageFixture())); expect(screen.queryByRole('heading', { name: 'Jobi Agent Execution Audit' })).toBeNull()
  view.unmount(); expect(apiRequest.mock.calls.every(([path]) => !path.includes('interactions') && !path.includes('agent-executions/'))).toBe(true)
})

it('renders Vietnamese dashboard labels without changing metric semantics', async () => {
  page('vi'); await screen.findByRole('heading', { name: 'Nhật ký thực thi Jobi Agent' })
  expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'In báo cáo' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Áp dụng bộ lọc' })).toBeTruthy()
  expect(screen.getByLabelText('Sắp xếp')).toBeTruthy()
})

it('preserves UTC elapsed windows across local timezone/daylight changes', () => {
  const now = new Date('2026-03-08T07:30:00Z'), request = usageRequest(initialFilters, now)
  expect(request.to).toBe(now.toISOString()); expect(Date.parse(request.to) - Date.parse(request.from)).toBe(7 * 86400000)
  expect(usageUrl(request, null)).not.toContain('undefined')
})

it.each([
  ['ESTIMATED',1.27,'$1.27','Estimated'],['PARTIAL',0.25,'$0.25','Partial estimate'],
  ['UNKNOWN',null,'Not available',''],['UNKNOWN',0,'Not available',''],
  ['NOT_APPLICABLE',null,'N/A',''],['ESTIMATED',0,'$0.00','Recorded estimate'],
  ['ESTIMATED',0.00000001,'$0.00000001','Estimated'],['PARTIAL',null,'Not available',''],
  ['ESTIMATED',-1,'Not available',''],['ESTIMATED','NaN','Not available',''],
  ['ESTIMATED',' ','Not available',''],['ESTIMATED',[],'Not available',''],['PARTIAL',0,'$0.00','Partial estimate · Recorded estimate'],
])('formats %s %s honestly without billing assumptions', (status,amount,value,label) => {
  expect(executionCost(status,amount,'en',text => text)).toEqual({value,label})
})

it('orders scope, platform strip, overview, whole-dashboard filters and compact audit rows', async () => {
  page(); await loaded()
  const scope = screen.getByLabelText('Applied reporting interval'), metrics = screen.getByRole('region', { name: 'Platform-wide AI metrics (all 5 regions)' }), filters = screen.getByRole('form',{name:'AI usage filters'}), recent = screen.getByRole('heading',{name:'Jobi Agent Execution Audit'})
  for (const [a,b] of [[scope,metrics],[metrics,filters],[screen.getByRole('heading',{name:'Outcome health'}),filters],[filters,recent]]) expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(filters.textContent).toContain('Filters apply to the entire dashboard.')
  const table = screen.getByRole('table',{name:'Agent Platform execution audit (UTC)'})
  expect(within(table).getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['Time','Agent','Model','Tools','Latency','Tokens','Cost','Outcome'])
  expect(screen.queryByText(/Free tier/i)).toBeNull()
})

it('recalculates all metrics through the server filter and supports server sort orders', async () => {
  page(); await loaded()
  apiRequest.mockImplementation(async url => (String(url).startsWith('/v2/admin/ai-regions') ? regionsFixture() : usageFixture({summary:{...usageFixture().summary,requests:1,failed:0,refused:1}})))
  fireEvent.change(screen.getByLabelText('Outcome'),{target:{value:'REFUSED'}}); fireEvent.click(screen.getByRole('button',{name:'Apply filters'})); await loaded()
  expect(query().get('outcome')).toBe('REFUSED')
  fireEvent.change(screen.getByLabelText('Sort'), { target: { value: 'latency_desc' } })
  await loaded()
  expect(query().get('sort')).toBe('latency_desc')
})

it('renders AI Functional Regions cards and supports View logs, Test probe, and strict PUT config save', async () => {
  apiRequest.mockImplementation(async (url, opts = {}) => {
    if (url === '/v2/admin/ai-regions?range=7d') return regionsFixture()
    if (url === '/v2/admin/ai-regions/HR_FIT_EVALUATION/logs?limit=25') {
      return {
        regionKey: 'HR_FIT_EVALUATION',
        items: [{
          id: '12',
          regionKey: 'HR_FIT_EVALUATION',
          provider: 'FALLBACK',
          modelName: 'deterministic-rubric-v2',
          outcome: 'FALLBACK',
          latencyMs: 15,
          referenceId: 'enrollment:11',
          summary: '3-pillar fit evaluation (CV match 88%)',
          createdAt: '2026-12-11T04:00:00Z',
        }],
      }
    }
    if (url === '/v2/admin/ai-regions/HR_FIT_EVALUATION/test' && opts.method === 'POST') {
      return { ok: true, provider: 'GEMINI', modelName: 'gemini-2.5-flash', latencyMs: 18, message: 'Reachable' }
    }
    if (url === '/v2/admin/ai-regions/HR_FIT_EVALUATION/config' && opts.method === 'PUT') {
      const sent = JSON.parse(opts.body)
      expect(Object.keys(sent).sort()).toEqual(['apiKey', 'baseUrl', 'clearApiKey', 'enabled', 'modelName', 'provider', 'timeoutMs'])
      expect(sent.provider).toBe('GEMINI')
      expect(sent.modelName).toBe('gemini-2.5-pro')
      return { ...regionsFixture().items[0], provider: 'GEMINI', modelName: 'gemini-2.5-pro', hasApiKey: true }
    }
    return usageFixture()
  })

  page()
  expect(await screen.findByRole('heading', { name: 'AI Functional Regions' })).toBeTruthy()
  expect(screen.getByText('HR Candidate Fit & Feedback Evaluator')).toBeTruthy()
  expect(screen.getByText('Jobi Agent Platform')).toBeTruthy()

  // Open Details logs modal
  const regionsSection = screen.getByRole('region', { name: 'AI Functional Regions' })
  const logButtons = within(regionsSection).getAllByRole('button', { name: 'Details' })
  fireEvent.click(logButtons[0])
  const logsDialog = await screen.findByRole('dialog', { name: /Execution logs · HR Candidate Fit/ })
  expect(within(logsDialog).getByText('320 ms')).toBeTruthy()
  expect(await within(logsDialog).findByText('3-pillar fit evaluation (CV match 88%)')).toBeTruthy()
  fireEvent.keyDown(logsDialog, { key: 'Escape' })

  // Open Configure API / Model modal, test connection, and save exact config keys
  const cfgButtons = screen.getAllByRole('button', { name: 'Configure API / Model' })
  fireEvent.click(cfgButtons[0])
  const cfgDialog = await screen.findByRole('dialog', { name: /Configure API \/ Model · HR Candidate Fit/ })
  fireEvent.change(within(cfgDialog).getByLabelText('Provider'), { target: { value: 'GEMINI' } })
  fireEvent.change(within(cfgDialog).getByLabelText('Model'), { target: { value: 'gemini-2.5-pro' } })
  fireEvent.change(within(cfgDialog).getByLabelText('Provider API Key'), { target: { value: 'secret-key-value' } })
  fireEvent.click(within(cfgDialog).getByRole('button', { name: 'Save configuration' }))
  expect(await within(cfgDialog).findByText('AI region configuration saved.')).toBeTruthy()

  fireEvent.click(within(cfgDialog).getByRole('button', { name: 'Test connection' }))
  expect(await within(cfgDialog).findByText('Connection probe succeeded')).toBeTruthy()
  expect(within(cfgDialog).getByText('Reachable')).toBeTruthy()

  // Enterprise AI Consumption (Billing Readiness) section renders aggregated table
  const billingSection = screen.getByRole('region', { name: 'Enterprise AI Consumption (Billing Readiness)' })
  expect(within(billingSection).getByText('TechCorp VN')).toBeTruthy()
  expect(within(billingSection).getByText('18,500')).toBeTruthy()
  expect(within(billingSection).getByText('$0.42')).toBeTruthy()
})

it('renders Platform KPI strip, global range bar, region tokens/cost, grouped enterprise breakdown, and log outcome filter', async () => {
  const multiRegions = {
    range: '7d',
    summary: {
      totalRequests: 25,
      succeeded: 21,
      fallback: 3,
      failed: 1,
      totalTokens: 54200,
      estimatedCostUsd: 1.35,
      avgLatencyMs: 280,
    },
    enterpriseUsage: [
      {
        enterpriseId: 11,
        enterpriseName: 'TechCorp VN',
        regionKey: 'HR_FIT_EVALUATION',
        totalRequests: 10,
        aiRequests: 9,
        fallbackRequests: 1,
        totalTokens: 12000,
        estimatedCostUsd: 0.30,
      },
      {
        enterpriseId: 11,
        enterpriseName: 'TechCorp VN',
        regionKey: 'JOB_WIZARD',
        totalRequests: 5,
        aiRequests: 4,
        fallbackRequests: 1,
        totalTokens: 8000,
        estimatedCostUsd: 0.25,
      },
    ],
    items: [
      {
        regionKey: 'HR_FIT_EVALUATION',
        displayName: 'HR Candidate Fit & Feedback Evaluator',
        provider: 'GEMINI',
        modelName: 'gemini-2.5-flash',
        enabled: true,
        managedBy: 'REGION_CONFIG',
        requests: 15,
        succeeded: 13,
        fallback: 2,
        failed: 0,
        totalTokens: 30000,
        estimatedCostUsd: 0.85,
        avgLatencyMs: 260,
      },
      {
        regionKey: 'JOB_WIZARD',
        displayName: 'Job Wizard AI',
        provider: 'GEMINI',
        modelName: 'gemini-2.5-flash',
        enabled: true,
        managedBy: 'REGION_CONFIG',
        requests: 10,
        succeeded: 8,
        fallback: 1,
        failed: 1,
        totalTokens: 24200,
        estimatedCostUsd: 0.50,
        avgLatencyMs: 310,
      },
    ],
  }

  apiRequest.mockImplementation(async url => {
    if (String(url).startsWith('/v2/admin/ai-regions/HR_FIT_EVALUATION/logs')) {
      return {
        regionKey: 'HR_FIT_EVALUATION',
        items: [{
          id: 'log-1',
          outcome: String(url).includes('outcome=FAILED') ? 'FAILED' : 'SUCCEEDED',
          provider: 'GEMINI',
          modelName: 'gemini-2.5-flash',
          latencyMs: 210,
          summary: String(url).includes('outcome=FAILED') ? 'Provider timeout log' : 'Normal log item',
          createdAt: '2026-12-11T04:00:00Z',
        }],
      }
    }
    if (String(url).startsWith('/v2/admin/ai-regions')) return multiRegions
    return usageFixture()
  })

  page()
  const platformStrip = await screen.findByRole('region', { name: 'Platform-wide AI metrics (all 5 regions)' })
  expect(within(platformStrip).getByText('54,200')).toBeTruthy()
  expect(within(platformStrip).getByText('$1.35')).toBeTruthy()
  expect(within(platformStrip).getByText('21 / 3 / 1')).toBeTruthy()
  expect(screen.getByText('30,000')).toBeTruthy()
  expect(screen.getByText('$0.85')).toBeTruthy()

  // Switch global reporting window top pill bar -> 30d reloads regions & executions
  fireEvent.click(within(screen.getByRole('group', { name: 'Global reporting window' })).getByRole('button', { name: '30d' }))
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('/v2/admin/ai-regions?range=30d', expect.anything()))

  // Custom date range validation + valid Apply sends custom from/to to BOTH endpoints
  fireEvent.click(within(screen.getByRole('group', { name: 'Global reporting window' })).getByRole('button', { name: 'Custom' }))
  const customForm = screen.getByRole('form', { name: 'Custom' })
  fireEvent.change(within(customForm).getByLabelText('From'), { target: { value: '2026-10-15' } })
  fireEvent.change(within(customForm).getByLabelText('To'), { target: { value: '2026-10-10' } })
  fireEvent.submit(customForm)
  expect(screen.getByRole('alert').textContent).toContain('End date must be on or after start date.')

  fireEvent.change(within(customForm).getByLabelText('To'), { target: { value: '2026-10-20' } })
  fireEvent.submit(customForm)
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
    '/v2/admin/ai-regions?range=custom&from=2026-10-15T00%3A00%3A00.000Z&to=2026-10-20T23%3A59%3A59.999Z',
    expect.anything(),
  ))

  // CSV formula injection defense & Print trigger
  expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"')
  expect(sanitizeCsvCell('+1+1')).toBe("'+1+1")
  expect(sanitizeCsvCell('-2*3')).toBe("'-2*3")
  expect(sanitizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)")
  const csv = buildUsageCsv({
    request: usageRequest(initialFilters, new Date('2026-12-21T00:00:00Z')),
    data: usageFixture({ executions: [{ ...usageFixture().executions[0], agentName: '=HYPERLINK("bad")' }] }),
    regions: multiRegions.items,
    enterpriseUsage: multiRegions.enterpriseUsage,
    platformSummary: multiRegions.summary,
    exportedAt: new Date('2026-12-21T00:00:00Z'),
  })
  expect(csv.filename).toBe('jobvibe-ai-usage-report-2026-12-21.csv')
  expect(csv.content).toContain('"\'=HYPERLINK(""bad"")"')
  const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
  fireEvent.click(screen.getByRole('button', { name: 'Print report' }))
  expect(printSpy).toHaveBeenCalledTimes(1)
  printSpy.mockRestore()

  // Grouped Enterprise AI Consumption row expands per-region breakdown
  const billingSection = screen.getByRole('region', { name: 'Enterprise AI Consumption (Billing Readiness)' })
  expect(within(billingSection).getByText('20,000')).toBeTruthy()
  expect(within(billingSection).getByText('$0.55')).toBeTruthy()
  const expandBtn = within(billingSection).getByRole('button', { name: /TechCorp VN/ })
  expect(expandBtn.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(expandBtn)
  expect(expandBtn.getAttribute('aria-expanded')).toBe('true')
  expect(within(billingSection).getAllByText('Region breakdown')).toHaveLength(2)

  // Logs dialog outcome filter sends &outcome=FAILED
  const regionsSection = screen.getByRole('region', { name: 'AI Functional Regions' })
  fireEvent.click(within(regionsSection).getAllByRole('button', { name: 'Details' })[0])
  const logsDialog = await screen.findByRole('dialog', { name: /Execution logs · HR Candidate Fit/ })
  expect(await within(logsDialog).findByText('Normal log item')).toBeTruthy()
  fireEvent.click(within(logsDialog).getByRole('button', { name: 'Failed' }))
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
    '/v2/admin/ai-regions/HR_FIT_EVALUATION/logs?limit=25&outcome=FAILED',
    expect.anything(),
  ))
  expect(await within(logsDialog).findByText('Provider timeout log')).toBeTruthy()
})
