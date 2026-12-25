// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiRequest } from '../../shared/api/httpClient.js'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import EnterpriseAnalyticsPage from './EnterpriseAnalyticsPage.jsx'
import EnterpriseWorkspace from './EnterpriseWorkspace.jsx'

vi.mock('../../shared/api/httpClient.js', () => ({ apiRequest: vi.fn(), API_BASE_URL: '/api' }))
const path = '/v2/enterprises/11/analytics'
const member = { enterpriseId: '11', name: 'Example Enterprise', membershipStatus: 'ACTIVE' }
const result = {
  programs: [{ scenarioId: '4', title: 'Example Program' }],
  counts: { enrollments: 6, started: 4, completed: 2, participants: 5 },
  detailStatus: 'AVAILABLE',
  tasks: [
    { taskId: '31', scenarioVersionId: '7', programTitle: 'Example Program', versionNumber: 1, position: 1, taskTitle: 'Review', notSubmitted: 2, drafts: 1, submitted: 1 },
    { taskId: '32', scenarioVersionId: '8', programTitle: 'Example Program', versionNumber: 2, position: 1, taskTitle: 'Review', notSubmitted: 0, drafts: 1, submitted: 1 },
  ],
}

function open(Component = EnterpriseAnalyticsPage, locale = 'en') {
  return render(<MemoryRouter><I18nProvider initialLocale={locale}><Component /></I18nProvider></MemoryRouter>)
}

function openJob() {
  return render(<MemoryRouter initialEntries={['/enterprise/analytics/4']}><I18nProvider initialLocale="en"><Routes>
    <Route path="/enterprise/analytics/:scenarioId" element={<EnterpriseAnalyticsPage />} />
  </Routes></I18nProvider></MemoryRouter>)
}

beforeEach(() => {
  apiRequest.mockReset()
  apiRequest.mockImplementation(url => {
    if (url === '/v2/enterprises/me') return Promise.resolve(member)
    if (url === path) return Promise.resolve(result)
    throw new Error('Unexpected analytics request')
  })
})
afterEach(cleanup)

it('starts at the current enterprise and renders localized totals in one summary without redundant evidence or task blocks', async () => {
  open(EnterpriseAnalyticsPage, 'vi')
  expect(await screen.findByText(/^33,3\s?%$/)).toBeTruthy()
  expect(screen.queryByRole('heading', { name: '1. Review' })).toBeNull()
  expect(screen.getByText('Người tham gia không trùng · 5')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: /bằng chứng/i })).toBeNull()
  expect(apiRequest.mock.calls.map(([url]) => url)).toEqual(['/v2/enterprises/me', path])
})

it('uses committed summary filters and ignores a superseded response', async () => {
  const defaultRead = apiRequest.getMockImplementation()
  let finish
  apiRequest.mockImplementation(url => {
    if (url.includes('/evidence')) return Promise.resolve({ items: [] })
    if (url.includes('status=ENROLLED')) return new Promise(resolve => { finish = resolve })
    if (url.includes('status=COMPLETED')) return Promise.resolve(result)
    return defaultRead(url)
  })
  open()
  await screen.findByText('33.3%')
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  fireEvent.change(screen.getByLabelText('Program'), { target: { value: '4' } })
  fireEvent.change(screen.getByLabelText('Through date'), { target: { value: '2026-10-20' } })
  fireEvent.change(screen.getByLabelText('Enrollment status'), { target: { value: 'ENROLLED' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  const oldCall = apiRequest.mock.calls.find(([url]) => url.includes('status=ENROLLED'))
  fireEvent.change(screen.getByLabelText('Enrollment status'), { target: { value: 'COMPLETED' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  expect(oldCall[1].signal.aborted).toBe(true)
  await screen.findByText('33.3%')
  expect(screen.getByRole('list', { name: 'Applied filters' }).textContent).toContain('Completed')
  finish({ ...result, counts: { enrollments: 90, started: 0, completed: 0 } })
  expect(apiRequest.mock.calls.some(([url]) => url.includes('/evidence'))).toBe(false)
  expect(screen.queryByText('90')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  await screen.findByText('33.3%')
  expect(apiRequest.mock.calls.at(-1)[0]).toBe(path)
})

it('distinguishes empty and small segments with compact totals', async () => {
  const defaultRead = apiRequest.getMockImplementation()
  apiRequest.mockImplementation(url => {
    if (url.includes('/evidence')) return Promise.reject(Error('maintenance'))
    if (url.includes('status=ENROLLED')) return Promise.resolve({ ...result, tasks: [], counts: { enrollments: 0, started: 0, completed: 0 }, detailStatus: 'EMPTY' })
    if (url === path) return Promise.resolve({ ...result, tasks: [], detailStatus: 'INSUFFICIENT' })
    return defaultRead(url)
  })
  open()
  expect(await screen.findByText('Insufficient data for the selected segment.')).toBeTruthy()
  expect(within(screen.getByLabelText('Participation summary')).getByText('—')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Progress by task' })).toBeNull()
  expect(screen.queryByText('Unique participants · 5')).toBeNull()
  expect(screen.getByText('6')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  fireEvent.change(screen.getByLabelText('Enrollment status'), { target: { value: 'ENROLLED' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  expect(await screen.findByText('No activity is available for this selection.')).toBeTruthy()
  expect(screen.queryByText('Insufficient data for the selected segment.')).toBeNull()
})

it('rejects a reversed date range and applies the corrected range', async () => {
  const defaultRead = apiRequest.getMockImplementation()
  apiRequest.mockImplementation(url => url.includes('from=2099-01-01&to=2099-01-02')
    ? Promise.resolve({ ...result, tasks: [], counts: { enrollments: 0, started: 0, completed: 0 }, detailStatus: 'EMPTY' })
    : defaultRead(url))
  open()
  await screen.findByText('33.3%')
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2099-01-01' } })
  fireEvent.change(screen.getByLabelText('Through date'), { target: { value: '2098-12-31' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  expect(screen.getByRole('alert').textContent).toBe('The registration start date must be on or before the end date.')
  expect(apiRequest).toHaveBeenCalledTimes(2)
  fireEvent.change(screen.getByLabelText('Through date'), { target: { value: '2099-01-02' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  await screen.findByText('No activity is available for this selection.')
  expect(apiRequest).toHaveBeenLastCalledWith(path + '?from=2099-01-01&to=2099-01-02', expect.anything())
})

it('clears stale candidate data when reloading after consent is revoked', async () => {
  const read = apiRequest.getMockImplementation()
  let shared = true
  apiRequest.mockImplementation(url => {
    if (url.includes('/participants?')) return Promise.resolve({ items: shared ? [
      { reference: '55', displayName: 'Shared candidate', status: 'COMPLETED', versionNumber: 1, enrolledAt: '2026-10-11T12:00:00Z' },
    ] : [] })
    if (url.includes('?scenarioId=4')) return Promise.resolve(result)
    return read(url)
  })
  openJob()
  await screen.findByText('Shared candidate')
  shared = false
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
  expect(screen.queryByText('Shared candidate')).toBeNull()
  await screen.findByText('No participants have shared evidence for these filters.')
})

it('paginates the published list 10 at a time and searches across all jobs', async () => {
  const defaults = apiRequest.getMockImplementation()
  const programs = Array.from({ length: 12 }, (_, index) => ({ scenarioId: String(index + 1), title: 'Position ' + String(index + 1).padStart(2, '0'), availability: 'AVAILABLE' }))
  apiRequest.mockImplementation(url => url === path ? Promise.resolve({ ...result, programs }) : defaults(url))
  open()
  await screen.findByText('Position 01')
  expect(screen.getAllByRole('link', { name: /View participants/ })).toHaveLength(10)
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  expect(screen.getAllByRole('link', { name: /View participants/ })).toHaveLength(2)
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search published jobs' }), { target: { value: '01' } })
  expect(screen.getAllByRole('link', { name: /View participants/ })).toHaveLength(1)
  expect(screen.getByText('Position 01')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Job availability'), { target: { value: 'ARCHIVED' } })
  expect(screen.getByText('No jobs match these filters.')).toBeTruthy()
})

it('numbers the 20 candidates on page one and resets selection when paging', async () => {
  const read = apiRequest.getMockImplementation()
  const candidates = Array.from({ length: 21 }, (_, index) => ({
    reference: String(101 + index), displayName: 'Participant ' + (index + 1), status: 'COMPLETED',
    versionNumber: 1, enrolledAt: '2026-10-11T12:00:00Z', completionReference: String(201 + index), canInvite: true,
  }))
  apiRequest.mockImplementation(url => {
    if (url.includes('/participants?')) {
      const qs = new URLSearchParams(url.split('?')[1])
      const page = Number(qs.get('page'))
      const size = Number(qs.get('size') || 20)
      return Promise.resolve({ items: candidates.slice(page * size, (page + 1) * size), hasNext: (page + 1) * size < candidates.length, totalCount: candidates.length })
    }
    if (url.includes('?scenarioId=4')) return Promise.resolve(result)
    return read(url)
  })
  openJob()
  await screen.findByText('Participant 1')
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(21)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select all applicants on this page' }))
  expect(screen.getByRole('button', { name: 'Bulk invite (20)' }).disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  const row = await screen.findByRole('row', { name: /Participant 21/ })
  expect(within(row).getByText('21')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Bulk invite (0)' }).disabled).toBe(true)
  fireEvent.change(screen.getByRole('combobox', { name: 'Rows per page' }), { target: { value: '10' } })
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(path + '/participants?scenarioId=4&sort=OLDEST&page=0&size=10', expect.anything()))
})

it('opens an owned job and keeps CV, WorkSample, 3-pillar Fit analysis, and DecisionEmailDialog actions scoped to each row', async () => {
  const row = {
    reference: '24', displayName: 'Shared Candidate', applicantName: 'Shared Candidate', applicantPhone: '0901234567',
    applicantEmail: 'shared@example.com', versionNumber: 2, status: 'COMPLETED', hasCv: true,
    appliedAt: '2026-10-12T12:00:00Z', enrolledAt: '2026-10-11T12:00:00Z', completedAt: '2026-10-12T12:00:00Z',
    finalizedTasks: 2, requiredTasks: 2, cvSubmissionId: '16', completionReference: '88', canInvite: true,
    researchAllowed: false, cvMatchPercent: 84, fitSignal: 'HIGH_FIT',
    invitation: { deliveryStatus: 'PENDING', responseStatus: 'PENDING' },
  }
  const hidden = { ...row, reference: '25', displayName: null, applicantName: null, applicantEmail: null, applicantPhone: null, hasCv: false, cvSubmissionId: null, canInvite: false, invitation: null }
  const defaultRead = apiRequest.getMockImplementation()
  apiRequest.mockImplementation((url, options = {}) => {
    if (url === path + '/participants/24/integrity-events?scenarioId=4') return Promise.resolve([
      { kind: 'TAB_HIDDEN', taskPosition: 1, recordedAt: '2026-10-11T12:15:00Z' },
    ])
    if (url.includes('/participants?')) return Promise.resolve({
      items: url.includes('sort=NAME') ? [hidden] : [row, hidden], hasNext: false, totalCount: 2,
    })
    if (url.includes('?scenarioId=4')) return Promise.resolve({
      ...result,
      programs: [{ scenarioId: '4', title: 'Example Program', targetRole: 'Backend Intern', careerTrack: 'Backend' }],
    })
    if (url === '/v2/enterprise/applications/24/evaluation') return Promise.resolve({
      hrDecision: 'PENDING', cvMatchPercent: 84, fitSignal: 'HIGH_FIT', provenance: 'FALLBACK',
      originalWorkSample: [{ taskId: '10', position: 1, taskTitle: 'Webhook Handler', taskType: 'PRACTICAL', deliverables: [{ definitionName: 'Design', format: 'TEXT', contentText: 'Idempotent key check' }] }],
      quizAnswers: [{ taskTitle: 'Screening Quiz', questions: [{ questionId: 'q1', questionText: 'Notice period?', options: ['2 weeks', '1 month'], selectedAnswer: '2 weeks' }] }],
    })
    if (url === '/v2/enterprise/email-config') return Promise.resolve({ provider: 'RESEND', fromEmail: 'hr@example.com', configured: true, hasResendApiKey: true, smtpTls: true })
    if (url === '/v2/enterprise/email-templates') return Promise.resolve([])
    if (url === '/v2/enterprise/applications/bulk-decision' && options?.method === 'POST') {
      const sent = JSON.parse(options.body)
      expect(sent.decision).toBe('SHORTLISTED')
      expect(sent.feedbackText).toBeTruthy()
      expect(sent.customSubject).toBeTruthy()
      expect(sent.customBody).toBeTruthy()
      expect(sent.subject).toBeUndefined()
      expect(sent.body).toBeUndefined()
      return Promise.resolve({
        total: 1,
        succeededCount: 1,
        failedCount: 0,
        results: [{ enrollmentId: '24', succeeded: true, status: 'SHORTLISTED', emailStatus: 'SENT', message: 'Decision applied.' }],
      })
    }
    return defaultRead(url)
  })
  render(<MemoryRouter initialEntries={['/enterprise/analytics']}><I18nProvider initialLocale="en"><Routes>
    <Route path="/enterprise/analytics" element={<EnterpriseAnalyticsPage />} />
    <Route path="/enterprise/analytics/:scenarioId" element={<EnterpriseAnalyticsPage />} />
  </Routes></I18nProvider></MemoryRouter>)
  fireEvent.click(await screen.findByRole('link', { name: 'Example Program' }))
  expect(await screen.findByRole('heading', { name: 'Backend Intern' })).toBeTruthy()
  expect(screen.getByText('Example Enterprise · Example Program · Backend')).toBeTruthy()
  const shared = await screen.findByRole('row', { name: /Shared Candidate/ })
  expect(within(shared).queryByText(/Waiting for delivery/)).toBeNull()
  fireEvent.click(within(shared).getByRole('button', { name: /View CV/ }))
  const cvDialog = await screen.findByRole('dialog', { name: /Candidate CV · Shared Candidate/ })
  expect(cvDialog.querySelector('iframe').getAttribute('src')).toBe('/api/v2/enterprise/applications/24/cv?inline=true')
  expect(within(cvDialog).getByRole('link', { name: 'Download PDF' }).getAttribute('href')).toBe('/api/v2/enterprise/applications/24/cv')
  fireEvent.keyDown(cvDialog, { key: 'Escape' })
  expect(within(shared).getByText('0901234567')).toBeTruthy()
  const anonymous = screen.getByRole('row', { name: /Candidate · #25/ })
  expect(within(anonymous).queryByRole('button', { name: /View CV/ })).toBeNull()
  expect(within(anonymous).queryByRole('button', { name: 'Invite' })).toBeNull()

  fireEvent.click(within(shared).getByRole('button', { name: 'View work' }))
  const sampleModal = await screen.findByRole('dialog', { name: /Shared Candidate/ })
  expect(await within(sampleModal).findByText('Idempotent key check')).toBeTruthy()
  expect(within(sampleModal).getByText('2 weeks')).toBeTruthy()
  fireEvent.click(within(sampleModal).getByRole('button', { name: 'Open Fit assessment' }))

  const details = await screen.findByRole('dialog', { name: 'Shared Candidate' })
  expect(within(details).getByText(/2 \/ 2/)).toBeTruthy()
  expect(within(details).queryByRole('button', { name: /Draft feedback with AI/i })).toBeNull()
  expect(within(details).getByRole('button', { name: 'Compare CV & JD' })).toBeTruthy()
  expect(await within(details).findByText(/Left the attempt tab/)).toBeTruthy()
  expect(apiRequest).toHaveBeenCalledWith(path + '/participants/24/integrity-events?scenarioId=4', expect.anything())
  fireEvent.keyDown(details, { key: 'Escape' })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Select all applicants on this page' }))
  expect(within(shared).getByRole('checkbox').checked).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Bulk invite (1)' }))
  const emailDialog = await screen.findByRole('dialog', { name: 'Bulk candidate decision' })
  expect(within(emailDialog).getByRole('region', { name: 'Live Email Preview' }).textContent).toContain('Shared Candidate')
  fireEvent.click(within(emailDialog).getByRole('tab', { name: 'Write Custom Message' }))
  fireEvent.change(within(emailDialog).getByLabelText('Email subject'), { target: { value: 'Interview Invite · {{candidateName}}' } })
  expect(within(emailDialog).getByRole('region', { name: 'Live Email Preview' }).textContent).toContain('Interview Invite · Shared Candidate')
  fireEvent.click(within(emailDialog).getByRole('button', { name: 'Send invitation' }))
  expect(await within(emailDialog).findByText(/Real email sent and in-app notification delivered/)).toBeTruthy()
  fireEvent.click(within(emailDialog).getByRole('button', { name: 'Done' }))

  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'NAME' } })
  await screen.findByRole('row', { name: /Candidate · #25/ })
  expect(screen.queryByText('Shared Candidate')).toBeNull()
  expect(apiRequest).toHaveBeenCalledWith(path + '/participants?scenarioId=4&sort=NAME&page=0&size=20', expect.anything())
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search candidates' }), { target: { value: '#25' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(path + '/participants?scenarioId=4&sort=NAME&page=0&size=20&q=%2325', expect.anything()))
})

it('stops at membership denial and never requests tenant data', async () => {
  apiRequest.mockResolvedValueOnce({ ...member, membershipStatus: 'SUSPENDED' })
  open()
  expect((await screen.findByRole('alert')).textContent).toBe('You do not have permission to view these analytics.')
  expect(apiRequest).toHaveBeenCalledTimes(1)
})

it('renders recruitment hub KPIs and links without requesting analytics details', async () => {
  apiRequest.mockImplementation(url => Promise.resolve({
    '/v2/enterprises/me': member,
    '/v2/enterprise/scenario-versions': [],
    '/v2/enterprises/11/participation-summary': [],
  }[url]))
  open(EnterpriseWorkspace)
  expect(await screen.findByRole('heading', { name: 'Job Posts' })).toBeTruthy()
  expect(screen.getAllByRole('link', { name: 'Create job from JD' })[0].getAttribute('href')).toBe('/enterprise/jobs/new')
  await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(3))
  expect(apiRequest.mock.calls.some(([url]) => url === path)).toBe(false)
})

it('opens Email Settings and Email Templates modals cleanly from Candidates & evaluation toolbar', async () => {
  const defaultRead = apiRequest.getMockImplementation()
  apiRequest.mockImplementation((url, options = {}) => {
    if (url.includes('/participants?')) return Promise.resolve({ items: [], hasNext: false, totalCount: 0 })
    if (url.includes('?scenarioId=4')) return Promise.resolve(result)
    if (url === '/v2/enterprise/email-config' && !options?.method) {
      return Promise.resolve({
        provider: 'SMTP', fromName: 'HR Team', fromEmail: 'hr@tech.test', replyTo: '',
        smtpHost: 'smtp.gmail.com', smtpPort: 587, smtpUsername: 'hr@tech.test',
        hasSmtpPassword: true, smtpTls: true, hasResendApiKey: false, configured: true,
      })
    }
    if (url === '/v2/enterprise/email-config' && options?.method === 'PUT') {
      const payload = JSON.parse(options.body)
      expect(payload.smtpTls).toBe(true)
      expect(payload.smtpStartTls).toBeUndefined()
      return Promise.resolve({ ...payload, hasSmtpPassword: true, hasResendApiKey: false, configured: true })
    }
    if (url === '/v2/enterprise/email-templates' && !options?.method) {
      return Promise.resolve([{
        id: 't1', enterpriseId: '11', templateType: 'INVITE', name: 'Fast-Track Invite',
        subjectTemplate: 'Welcome {{candidateName}}', bodyTemplate: 'Hi!', defaultTemplate: true,
      }])
    }
    if (url === '/v2/enterprise/email-templates/t2' && options?.method === 'PUT') {
      const payload = JSON.parse(options.body)
      expect(payload.defaultTemplate).toBe(true)
      return Promise.resolve({ id: 't2', enterpriseId: '11', ...payload })
    }
    if (url === '/v2/enterprise/email-templates' && options?.method === 'POST') {
      const payload = JSON.parse(options.body)
      expect(payload.templateType).toBe('INVITE')
      expect(payload.subjectTemplate).toBe('Thanks')
      expect(payload.bodyTemplate).toBe('Best')
      expect(payload.kind).toBeUndefined()
      expect(payload.subject).toBeUndefined()
      return Promise.resolve({ id: 't2', enterpriseId: '11', ...payload })
    }
    return defaultRead(url)
  })
  openJob()
  fireEvent.click(await screen.findByRole('button', { name: 'Email Settings' }))
  const settingsDialog = await screen.findByRole('dialog', { name: 'Email Settings' })
  expect((await within(settingsDialog).findAllByDisplayValue('hr@tech.test')).length).toBeGreaterThanOrEqual(1)
  fireEvent.click(within(settingsDialog).getByRole('button', { name: 'Save email configuration' }))
  expect(await within(settingsDialog).findByText('Email configuration saved.')).toBeTruthy()
  fireEvent.keyDown(settingsDialog, { key: 'Escape' })

  fireEvent.click(screen.getByRole('button', { name: 'Email Templates' }))
  const tplDialog = await screen.findByRole('dialog', { name: 'Email Templates' })
  expect(await within(tplDialog).findByDisplayValue('Fast-Track Invite')).toBeTruthy()
  fireEvent.click(within(tplDialog).getByRole('button', { name: 'New template' }))
  fireEvent.change(within(tplDialog).getByLabelText('Template name'), { target: { value: 'Polite Note' } })
  fireEvent.change(within(tplDialog).getByLabelText('Email subject'), { target: { value: 'Thanks' } })
  fireEvent.change(within(tplDialog).getByLabelText('Email body'), { target: { value: 'Best' } })
  fireEvent.click(within(tplDialog).getByRole('button', { name: 'Create template' }))
  expect(await within(tplDialog).findByText('Email template saved.')).toBeTruthy()
  fireEvent.click(within(tplDialog).getByRole('button', { name: 'Bold' }))
  expect(within(tplDialog).getByLabelText('Email body').value).toContain('**important text**')
})

it('enforces Wave 6 bulk conflict safe-skip, single reversal confirmation, and hides Generate AI feedback in DecisionEmailDialog', async () => {
  const defaultRead = apiRequest.getMockImplementation()
  const bulkPayloads = []
  apiRequest.mockImplementation((url, options = {}) => {
    if (url.includes('/participants?')) {
      return Promise.resolve({
        items: [
          {
            reference: '24',
            applicantName: 'Pending Candidate',
            displayName: 'Pending Candidate',
            applicantEmail: 'pending@example.com',
            versionNumber: 1,
            enrolledAt: '2026-12-08T10:00:00Z',
            completedAt: '2026-12-08T10:05:00Z',
            status: 'COMPLETED',
            requiredTasks: 1,
            finalizedTasks: 1,
            hasCv: true,
            canInvite: true,
            hrDecision: 'PENDING',
            cvMatchPercent: 84,
            fitSignal: 'HIGH_FIT',
          },
          {
            reference: '25',
            applicantName: 'Already Invited',
            displayName: 'Already Invited',
            applicantEmail: 'invited@example.com',
            versionNumber: 1,
            enrolledAt: '2026-12-08T10:00:00Z',
            completedAt: '2026-12-08T10:05:00Z',
            status: 'COMPLETED',
            requiredTasks: 1,
            finalizedTasks: 1,
            hasCv: true,
            canInvite: true,
            hrDecision: 'SHORTLISTED',
            decisionAt: '2026-12-09T09:00:00Z',
            cvMatchPercent: 90,
            fitSignal: 'HIGH_FIT',
          },
        ],
        hasNext: false,
        totalCount: 2,
      })
    }
    if (url.includes('?scenarioId=4')) return Promise.resolve(result)
    if (url === '/v2/enterprise/email-templates') return Promise.resolve([])
    if (url === '/v2/enterprise/email-config') return Promise.resolve({ configured: true, provider: 'SMTP' })
    if (url === '/v2/enterprise/applications/bulk-decision' && options?.method === 'POST') {
      const payload = JSON.parse(options.body)
      bulkPayloads.push(payload)
      return Promise.resolve({
        total: 2,
        succeededCount: payload.skipAlreadyDecided ? 1 : 2,
        skippedCount: payload.skipAlreadyDecided ? 1 : 0,
        failedCount: 0,
        results: [
          { enrollmentId: '24', succeeded: true, status: 'SHORTLISTED', emailStatus: 'SENT' },
          payload.skipAlreadyDecided
            ? { enrollmentId: '25', succeeded: true, status: 'SKIPPED_ALREADY_DECIDED', emailStatus: 'SKIPPED' }
            : { enrollmentId: '25', succeeded: true, status: 'SHORTLISTED', emailStatus: 'SENT' },
        ],
      })
    }
    return defaultRead(url)
  })

  openJob()
  const selectAll = await screen.findByRole('checkbox', { name: 'Select all applicants on this page' })
  fireEvent.click(selectAll)
  fireEvent.click(screen.getByRole('button', { name: 'Bulk invite (2)' }))
  const bulkDialog = await screen.findByRole('dialog', { name: 'Bulk candidate decision' })
  expect(within(bulkDialog).getByRole('region', { name: 'Already-decided conflict guard' })).toBeTruthy()
  expect(within(bulkDialog).queryByRole('button', { name: /Generate AI feedback/i })).toBeNull()

  const overrideBox = within(bulkDialog).getByRole('checkbox', { name: /Also include & override/i })
  expect(overrideBox.checked).toBe(false)
  fireEvent.click(within(bulkDialog).getByRole('button', { name: 'Send invitation' }))

  expect(await within(bulkDialog).findByText(/Skipped \(already decided\): 1/)).toBeTruthy()
  expect(bulkPayloads[0].skipAlreadyDecided).toBe(true)
  fireEvent.click(within(bulkDialog).getByRole('button', { name: 'Done' }))

  // Single decision reversal soft guard
  const decidedRow = screen.getByRole('row', { name: /Already Invited/ })
  fireEvent.click(within(decidedRow).getByRole('button', { name: 'Reject' }))
  const singleDialog = await screen.findByRole('dialog', { name: 'Send HR decision & email' })
  expect(within(singleDialog).queryByRole('button', { name: /Generate AI feedback/i })).toBeNull()
  expect(within(singleDialog).getByText('Decision change warning')).toBeTruthy()
  const submitBtn = within(singleDialog).getByRole('button', { name: 'Send polite response' })
  expect(submitBtn.disabled).toBe(true)
  fireEvent.click(within(singleDialog).getByRole('checkbox', { name: 'Confirm decision change' }))
  expect(submitBtn.disabled).toBe(false)
})

it('preserves finalized NOT_SUITABLE/INVITED stages when viewing evaluation, promotes SUBMITTED, uses DD/MM/YYYY deadlines, and renders 1 applicant', async () => {
  const read = apiRequest.getMockImplementation()
  apiRequest.mockImplementation(url => {
    if (url.includes('/participants?')) {
      return Promise.resolve({
        items: [
          {
            reference: '41',
            displayName: 'Final Rejected',
            applicantName: 'Final Rejected',
            status: 'COMPLETED',
            reviewStage: 'NOT_SUITABLE',
            hrDecision: 'NOT_SUITABLE',
            emailDeliveryStatus: 'SENT',
            versionNumber: 1,
            enrolledAt: '2026-12-10T10:00:00Z',
            hasCv: true,
            canInvite: true,
          },
          {
            reference: '42',
            displayName: 'Pending Submitted',
            applicantName: 'Pending Submitted',
            status: 'COMPLETED',
            reviewStage: 'SUBMITTED',
            hrDecision: 'PENDING',
            versionNumber: 1,
            enrolledAt: '2026-12-10T10:00:00Z',
            hasCv: true,
            canInvite: true,
          },
        ],
        hasNext: false,
        totalCount: 2,
      })
    }
    if (url.includes('?scenarioId=4')) {
      return Promise.resolve({
        ...result,
        programs: [
          {
            scenarioId: '4',
            title: 'AI Product Case',
            targetRole: 'Senior AI Engineer',
            careerTrack: 'AI Engineering',
            applicationDeadline: '2026-12-31T23:59:59Z',
            applicantsCount: 1,
          },
        ],
      })
    }
    if (url === path) {
      return Promise.resolve({
        ...result,
        programs: [
          {
            scenarioId: '4',
            title: 'AI Product Case',
            targetRole: 'Senior AI Engineer',
            careerTrack: 'AI Engineering',
            applicationDeadline: '2026-12-31T23:59:59Z',
            applicantsCount: 1,
          },
        ],
      })
    }
    if (url === '/v2/enterprise/applications/41/evaluation') {
      return Promise.resolve({
        enrollmentId: '41',
        hrDecision: 'NOT_SUITABLE',
        reviewStage: 'REVIEWING',
        cvMatchPercent: 52,
        fitSignal: 'NEEDS_REVIEW',
        originalWorkSample: [],
        quizAnswers: [],
      })
    }
    if (url === '/v2/enterprise/applications/42/evaluation') {
      return Promise.resolve({
        enrollmentId: '42',
        hrDecision: 'PENDING',
        cvMatchPercent: 88,
        fitSignal: 'HIGH_FIT',
        originalWorkSample: [],
        quizAnswers: [],
      })
    }
    return read(url)
  })

  const overview = open()
  expect(await screen.findByText('31/12/2026')).toBeTruthy()
  expect(screen.getByText('1 applicant')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Senior AI Engineer' })).toBeTruthy()
  overview.unmount()

  openJob()
  const rejectedRow = await screen.findByRole('row', { name: /Final Rejected/ })
  expect(within(rejectedRow).getByText('Not suitable')).toBeTruthy()
  fireEvent.click(within(rejectedRow).getByRole('button', { name: 'View analysis' }))
  const drawer = await screen.findByRole('dialog', { name: 'Final Rejected' })
  await waitFor(() => expect(within(drawer).getByLabelText('Application status').value).toBe('NOT_SUITABLE'))
  fireEvent.keyDown(drawer, { key: 'Escape' })
  expect(within(rejectedRow).getByText('Not suitable')).toBeTruthy()
  expect(within(rejectedRow).queryByText('Employer reviewing')).toBeNull()

  const submittedRow = screen.getByRole('row', { name: /Pending Submitted/ })
  fireEvent.click(within(submittedRow).getByRole('button', { name: 'View analysis' }))
  await screen.findByRole('dialog', { name: 'Pending Submitted' })
  await waitFor(() => expect(within(submittedRow).getByText('Employer reviewing')).toBeTruthy())
})
