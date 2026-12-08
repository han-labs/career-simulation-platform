// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import { apiRequest, invalidateAccount } from '../../../shared/api/httpClient.js'
import KnowledgeBaseBatchTest from './KnowledgeBaseBatchTest.jsx'

vi.mock('../../../shared/api/httpClient.js', async importOriginal => ({ ...await importOriginal(), apiRequest: vi.fn() }))

const publishedSources = [
  { id: 'deploy-v2', title: 'Deployment guide', versionNumber: 2 },
  { id: 'test-v1', title: 'Testing guide', versionNumber: 1 },
]
const options = { models: [{ key: 'fixture-model', available: true }, { key: 'disabled-model', available: false }] }
const passage = (id, versionId, title) => ({ chunkId: id, versionId, title, knowledgeBaseId: 'kb-1', text: 'Synthetic evidence passage' })
const result = (id, overrides = {}) => ({
  id, executionMode: 'KB_TEST', knowledgeBaseId: 'kb-1', initiatedByUserId: '5', status: 'SUCCEEDED',
  toolStepsAndSources: [], latencyMs: 35, ...overrides,
})

beforeEach(() => { apiRequest.mockReset(); sessionStorage.clear(); localStorage.clear() })
afterEach(cleanup)

function page(id = 'kb-1', owner = '5', choices = options) {
  return <I18nProvider><KnowledgeBaseBatchTest key={`${owner}:${id}`} owner={owner} id={id} options={choices} active publishedSources={publishedSources} /></I18nProvider>
}

function batchForm(text) {
  fireEvent.change(screen.getByLabelText('Test questions'), { target: { value: text } })
}

const runButton = () => screen.getByRole('button', { name: 'Run batch' })
const row = name => within(screen.getByRole('rowheader', { name: new RegExp('^' + name) }).closest('tr'))
const posts = () => apiRequest.mock.calls.filter(([, request]) => request?.method === 'POST')

it('runs sequentially, checks exact version and rank, and filters independent diagnoses', async () => {
  const sources = [passage('a', 'deploy-v1', 'Deployment guide'), passage('b', 'deploy-v2', 'Deployment guide')]
  let completeFirst
  const executions = [
    result('r1', { toolStepsAndSources: [{ sources }] }),
    result('r2', { toolStepsAndSources: [{ sources: [sources[0]] }] }),
    result('r3'),
    result('r4', { toolStepsAndSources: [{ sources: [sources[1]] }], latencyMs: null }),
  ]
  apiRequest.mockImplementation(async (path, request) => {
    if (request?.method === 'POST') return { id: 'r' + posts().length }
    const execution = executions.find(item => path.endsWith('/' + item.id))
    if (execution.id === 'r1') return new Promise(resolve => { completeFirst = () => resolve(execution) })
    return execution
  })
  render(page()); batchForm(' First match \n\nOld version\nWithout evidence\nWithout expectation ')
  fireEvent.click(screen.getByText('Expected sources (optional)'))
  for (const label of ['1. First match', '2. Old version', '3. Without evidence']) {
    fireEvent.change(screen.getByLabelText(label), { target: { value: 'deploy-v2' } })
  }
  fireEvent.click(runButton()); fireEvent.click(runButton())
  await waitFor(() => expect(completeFirst).toBeTypeOf('function'), { timeout: 3000 })
  expect(posts()).toHaveLength(1)
  await act(async () => { completeFirst() })
  await row('Without expectation').findByText('Needs review', {}, { timeout: 7000 })
  expect(row('First match').getByText('Expected source found')).toBeTruthy()
  expect(row('First match').getByText('Expected source #2')).toBeTruthy()
  expect(row('First match').getByText('35 ms')).toBeTruthy()
  expect(row('Old version').getByText('Expected source missing')).toBeTruthy()
  expect(row('Without evidence').getByText('No evidence')).toBeTruthy()
  const payloads = posts().map(([, request]) => JSON.parse(request.body))
  expect(payloads.map(payload => payload.query)).toEqual(['First match', 'Old version', 'Without evidence', 'Without expectation'])
  expect(new Set(payloads.map(payload => payload.requestId)).size).toBe(4)
  expect(payloads[0]).toMatchObject({ retrievalOnly: true, topK: 5, modelKey: null })
  expect(payloads[0]).not.toHaveProperty('expected')
  fireEvent.change(screen.getByLabelText('Filter batch results'), { target: { value: 'missing' } })
  expect(screen.getByRole('rowheader', { name: /Old version/ })).toBeTruthy()
  expect(screen.queryByRole('rowheader', { name: /First match/ })).toBeNull()
}, 10000)

it('shows passages and the provider error independently after an answer failure', async () => {
  const source = passage('a', 'deploy-v2', 'Deployment guide')
  apiRequest.mockImplementation(async (_path, request) => request?.method === 'POST' ? { id: 'answer-1' } : result('answer-1', {
    status: 'FAILED', errorCode: 'PROVIDER_UNAVAILABLE', toolStepsAndSources: [{ sources: [source] }],
  }))
  render(page()); batchForm('Question with provider failure')
  fireEvent.change(screen.getByLabelText('Test mode'), { target: { value: 'answer' } })
  expect(within(screen.getByLabelText('Answer model')).getAllByRole('option')).toHaveLength(1)
  fireEvent.click(runButton())
  await row('Question with provider failure').findByText('Execution error', {}, { timeout: 3000 })
  expect(row('Question with provider failure').getByText('#1 · Deployment guide')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'View case 1' }))
  const detail = screen.getByRole('dialog')
  expect(await within(detail).findByText('Synthetic evidence passage')).toBeTruthy()
  expect(within(detail).getByText('PROVIDER_UNAVAILABLE')).toBeTruthy()
  expect(JSON.parse(posts()[0][1].body)).toMatchObject({ retrievalOnly: false, modelKey: 'fixture-model' })
})

it('stops the queue even during submission and restores saved runs with reads only', async () => {
  let accept
  apiRequest.mockImplementation(async (_path, request) => request?.method === 'POST'
    ? new Promise(resolve => { accept = () => resolve({ id: 'received' }) }) : result('received'))
  const view = render(page()); batchForm('Accepted question\nUnsent question')
  fireEvent.click(runButton())
  fireEvent.click(screen.getByRole('button', { name: 'Stop batch' }))
  expect(await row('Unsent question').findByText('Skipped')).toBeTruthy()
  await act(async () => { accept() })
  await row('Accepted question').findByText('Succeeded', {}, { timeout: 3000 })
  expect(posts()).toHaveLength(1)
  view.unmount()
  const reads = () => apiRequest.mock.calls.filter(([path]) => path.endsWith('/received'))
  render(page())
  await row('Accepted question').findByText('Succeeded')
  expect(reads()).toHaveLength(2)
  fireEvent.focus(window)
  await waitFor(() => expect(reads()).toHaveLength(3))
  expect(posts()).toHaveLength(1)
})

it('pauses on rate limits and preserves the earlier successful row', async () => {
  apiRequest.mockImplementation(async (_path, request) => {
    if (request?.method !== 'POST') return result('first')
    if (posts().length === 1) return { id: 'first' }
    throw Object.assign(new Error('Too many requests. Wait before trying again.'), { status: 429 })
  })
  render(page()); batchForm('Prior success\nRate limited\nUnsent after limit')
  fireEvent.click(runButton())
  await row('Unsent after limit').findByText('Skipped', {}, { timeout: 4000 })
  expect(row('Prior success').getByText('Succeeded')).toBeTruthy()
  expect(row('Rate limited').getByText('Request rejected')).toBeTruthy()
  expect(posts()).toHaveLength(2)
})

it('rechecks an accepted execution after a read error without resubmitting it', async () => {
  let reads = 0
  apiRequest.mockImplementation(async (_path, request) => {
    if (request?.method === 'POST') return { id: 'pending' }
    if (++reads === 1) throw new Error('Network unavailable')
    return result('pending')
  })
  render(page()); batchForm('Accepted before error\nUnsent after error')
  fireEvent.click(runButton())
  await row('Accepted before error').findByText('Check execution', {}, { timeout: 3000 })
  expect(runButton().disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Refresh results' }))
  await row('Accepted before error').findByText('Succeeded')
  expect(row('Unsent after error').getByText('Skipped')).toBeTruthy()
  expect(posts()).toHaveLength(1)
})

it('backs off on a rate-limited saved read without sending any new execution', async () => {
  let reads = 0
  apiRequest.mockImplementation(async (_path, request) => {
    if (request?.method === 'POST') return { id: 'saved-run' }
    if (++reads === 2) throw Object.assign(new Error('Gateway limit'), { status: 429, retryAfterMs: 100 })
    return result('saved-run')
  })
  const view = render(page()); batchForm('Saved question')
  fireEvent.click(runButton())
  await row('Saved question').findByText('Succeeded', {}, { timeout: 3000 })
  view.unmount()
  render(page())
  await row('Saved question').findByText('Succeeded', {}, { timeout: 3000 })
  expect(reads).toBe(3)
  expect(posts()).toHaveLength(1)
})

it.each(['knowledge base', 'account'])('drops in-flight work after the %s changes', async changed => {
  let complete
  apiRequest.mockImplementation(async (_path, request) => new Promise(resolve => {
    complete = () => resolve({ id: 'late' })
    expect(request.signal).toBeDefined()
  }))
  const view = render(page()); batchForm('Private old query\nNever submit')
  fireEvent.click(runButton())
  if (changed === 'knowledge base') {
    view.rerender(page('kb-2'))
  } else act(() => invalidateAccount())
  expect(posts()[0][1].signal.aborted).toBe(true)
  await act(async () => { complete() })
  expect(screen.queryByRole('heading', { name: 'Batch results' })).toBeNull()
  expect(apiRequest.mock.calls).toHaveLength(1)
})

it('validates case count, query length and Top K before submission', () => {
  render(page()); batchForm(Array.from({ length: 21 }, (_, index) => `Q ${index + 1}`).join('\n'))
  expect(screen.getByText('Enter at most 20 questions.')).toBeTruthy()
  expect(runButton().disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Test questions'), { target: { value: 'a'.repeat(2001) } })
  expect(screen.getByText('Each question must fit within 2,000 characters.')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Test questions'), { target: { value: 'Valid question' } })
  fireEvent.change(screen.getByLabelText('Maximum retrieved passages'), { target: { value: '11' } })
  expect(runButton().disabled).toBe(true)
  expect(posts()).toHaveLength(0)
})


it('requires explicit selection when only a stored answer model is available', () => {
  render(page('kb-1', '5', { models: [{ key: 'opaque', model: 'Fixture managed model', available: true, managed: true }] }))
  batchForm('Synthetic question')
  fireEvent.change(screen.getByLabelText('Test mode'), { target: { value: 'answer' } })
  const picker = screen.getByLabelText('Answer model')
  expect(picker.value).toBe('')
  expect(runButton().disabled).toBe(true)
  expect(within(picker).getByRole('option', { name: 'Fixture managed model · Stored key' }).value).toBe('opaque')
  fireEvent.change(picker, { target: { value: 'opaque' } })
  expect(runButton().disabled).toBe(false)
  expect(posts()).toHaveLength(0)
})
