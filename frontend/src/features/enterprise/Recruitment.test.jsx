// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import RecruitmentDialog from './RecruitmentDialog.jsx'
import RecruitmentConsent from './RecruitmentConsent.jsx'
import RecruitmentInbox from './RecruitmentInbox.jsx'

vi.mock('../../shared/api/httpClient.js', () => ({ apiRequest: vi.fn() }))

const recipient = { reference: '42', programTitle: 'Fixture programme', versionNumber: 2 }
const preview = { previewId: 'fixture-preview', recipients: [recipient], skipped: 2 }
const previewPath = '/v2/enterprise/recruitment/previews'
const scope = 'scenarioId=10&status=COMPLETED'
const invitation = { id: '12', enterprise: 'Fixture A', programTitle: 'Practice', versionNumber: 1, title: 'Interview',
  body: 'Discuss the exercise.', nextStep: 'Private next step', responseStatus: 'PENDING' }

function show(component, locale = 'en') {
  return render(<I18nProvider initialLocale={locale}>{component}</I18nProvider>)
}

function button(name) { return screen.getByRole('button', { name }) }
function writeDraft() {
  fireEvent.change(screen.getByLabelText('Invitation title'), { target: { value: 'Interview invitation' } })
  fireEvent.change(screen.getByLabelText('Invitation message'), { target: { value: 'Please review the invite.' } })
  fireEvent.change(screen.getByLabelText('Next step after acceptance'), { target: { value: 'Choose a slot.' } })
}
function violation(message, detail = {}) { return Object.assign(new Error(message), detail) }

beforeEach(() => apiRequest.mockReset())
afterEach(cleanup)

it('uses committed filters and the default batch limit and confirms a frozen set only once', async () => {
  const onChanged = vi.fn()
  apiRequest.mockResolvedValueOnce(preview)
  let finish
  apiRequest.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  show(<RecruitmentDialog references={null} query={scope} onChanged={onChanged} onClose={vi.fn()} />)
  expect(screen.getByLabelText('Maximum recipients in current filters').value).toBe('20')
  writeDraft()
  fireEvent.click(button('Review recipients'))
  await screen.findByText(/Fixture programme/)
  expect(apiRequest).toHaveBeenCalledWith(previewPath + '?' + scope, expect.objectContaining({ body: '{"limit":20}' }))
  const send = button('Send invitations (1)')
  fireEvent.click(send)
  fireEvent.click(send)
  expect(apiRequest).toHaveBeenCalledTimes(2)
  expect(apiRequest.mock.calls[1][0]).toBe(previewPath + '/fixture-preview/send')
  expect(JSON.parse(apiRequest.mock.calls[1][1].body)).toEqual({
    title: 'Interview invitation', body: 'Please review the invite.', nextStep: 'Choose a slot.',
  })
  await act(async () => finish({ invitations: [], skipped: 1, deliveryFailed: false }))
  expect(screen.getByText('Recruitment invitation cannot be sent because the required participant authorization is not available.')).toBeTruthy()
  expect(onChanged).toHaveBeenCalledTimes(1)
})

it('retains the draft after a save failure and requires reconfirmation after a scope error', async () => {
  const saveError = 'Recruitment invitation could not be sent. Please try again later.'
  const scopeError = 'Some participant information cannot be shared under the current authorization.'
  apiRequest.mockResolvedValueOnce(preview).mockRejectedValueOnce(violation(saveError, { status: 503 }))
    .mockRejectedValueOnce(violation(scopeError, { status: 400 }))
  show(<RecruitmentDialog references={['42']} query="" onChanged={vi.fn()} onClose={vi.fn()} />)
  writeDraft()
  fireEvent.click(button('Review recipients'))
  fireEvent.click(await screen.findByRole('button', { name: 'Send invitations (1)' }))
  expect(await screen.findByText(saveError)).toBeTruthy()
  fireEvent.click(button('Send invitations (1)'))
  expect(await screen.findByText(scopeError)).toBeTruthy()
  expect(screen.getByLabelText('Invitation title').value).toBe('Interview invitation')
  expect(screen.queryByRole('button', { name: 'Send invitations (1)' })).toBeNull()
  fireEvent.click(button('Review recipients'))
  expect(await screen.findByRole('button', { name: 'Send invitations (1)' })).toBeTruthy()
  expect(apiRequest).toHaveBeenCalledTimes(3)
})

it('marks the exact invalid field in the composer', async () => {
  apiRequest.mockResolvedValueOnce(preview).mockRejectedValueOnce(violation('Review the invitation fields.', {
    status: 422, payload: { fieldErrors: [{ field: 'nextStep', message: 'Enter a value for this field.' }] },
  }))
  show(<RecruitmentDialog references={['42']} query="" onChanged={vi.fn()} onClose={vi.fn()} />)
  writeDraft()
  fireEvent.click(button('Review recipients'))
  fireEvent.click(await screen.findByRole('button', { name: 'Send invitations (1)' }))
  await screen.findByText('Enter a value for this field.')
  expect(screen.getByLabelText('Next step after acceptance').getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByLabelText('Invitation title').getAttribute('aria-invalid')).toBe('false')
})

it('uses the completion resource and changes each enterprise consent separately', async () => {
  apiRequest.mockResolvedValueOnce({ enterprise: 'Fixture A', recruitmentContact: false, completionShare: true })
    .mockResolvedValueOnce({ enterprise: 'Fixture A', recruitmentContact: true, completionShare: true })
    .mockResolvedValueOnce({ enterprise: 'Fixture A', recruitmentContact: false, completionShare: true })
  show(<RecruitmentConsent completionId="42" />)
  fireEvent.click(button('Manage enterprise sharing'))
  fireEvent.click(await screen.findByRole('button', { name: /Grant permission.*Allow recruitment/ }))
  fireEvent.click(await screen.findByRole('button', { name: /Revoke permission.*Allow recruitment/ }))
  expect(apiRequest.mock.calls.map(([url]) => url)).toEqual(Array(3).fill('/v2/completions/42/recruitment-consent'))
  expect(apiRequest.mock.calls.slice(1).map(([, opts]) => JSON.parse(opts.body))).toEqual([
    { purpose: 'RECRUITMENT_CONTACT', enabled: true }, { purpose: 'RECRUITMENT_CONTACT', enabled: false },
  ])
})

it('shows the next step only when the server confirms the Student accepted', async () => {
  apiRequest.mockResolvedValueOnce({ invitations: [invitation] })
    .mockResolvedValueOnce({ ...invitation, responseStatus: 'ACCEPTED' })
  show(<RecruitmentInbox />)
  fireEvent.click(button('View recruitment invitations'))
  const accept = await screen.findByRole('button', { name: 'Accept invitation' })
  expect(screen.queryByText('Private next step')).toBeNull()
  fireEvent.click(accept)
  expect(await screen.findByText('Private next step')).toBeTruthy()
  expect(JSON.parse(apiRequest.mock.calls[1][1].body)).toEqual({ response: 'ACCEPTED' })
})

it('shows declined status in Vietnamese and keeps the next step hidden', async () => {
  apiRequest.mockResolvedValueOnce({ invitations: [invitation] })
    .mockResolvedValueOnce({ ...invitation, responseStatus: 'DECLINED' })
  show(<RecruitmentInbox />, 'vi')
  fireEvent.click(button('Xem lời mời tuyển dụng'))
  fireEvent.click(await screen.findByRole('button', { name: 'Từ chối lời mời' }))
  expect(await screen.findByText('Đã từ chối lời mời')).toBeTruthy()
  expect(screen.queryByText('Private next step')).toBeNull()
})
