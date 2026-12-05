// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { apiRequest } from '../../shared/api/httpClient.js'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import ApplicationReview from './ApplicationReview.jsx'

vi.mock('../../shared/api/httpClient.js', async original => ({ ...await original(), apiRequest: vi.fn() }))
afterEach(() => { cleanup(); vi.resetAllMocks() })

it('updates only the explicitly selected milestone and uses the saved timestamps', async () => {
  const path = '/v2/enterprises/8/analytics/participants/10/review'
  apiRequest.mockResolvedValueOnce({ reviewStartedAt: null, reviewedAt: null })
    .mockResolvedValueOnce({ reviewStartedAt: '2026-11-28T09:00:00Z', reviewedAt: null })
    .mockResolvedValueOnce({ reviewStartedAt: '2026-11-28T09:00:00Z', reviewedAt: '2026-11-28T09:01:00Z' })
  render(<I18nProvider initialLocale="en"><ApplicationReview path={path} /></I18nProvider>)
  const start = await screen.findByRole('button', { name: 'Start review' })
  expect(apiRequest).toHaveBeenCalledTimes(1)
  fireEvent.click(start)
  fireEvent.click(await screen.findByRole('button', { name: 'Mark as reviewed' }))
  expect(await screen.findByText('Review completed')).toBeTruthy()
  expect(apiRequest.mock.calls.slice(1).map(([url, options]) => [url, options.method, JSON.parse(options.body).stage]))
    .toEqual([[path, 'PUT', 'REVIEWING'], [path, 'PUT', 'REVIEWED']])
})

it('does not advance after a rejected write and can refresh the saved status', async () => {
  apiRequest.mockResolvedValueOnce({ reviewStartedAt: null, reviewedAt: null })
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce({ reviewStartedAt: '2026-11-28T09:00:00Z', reviewedAt: null })
  render(<I18nProvider initialLocale="en"><ApplicationReview path="/v2/enterprises/8/analytics/participants/10/review" /></I18nProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Start review' }))
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.getByText('Waiting for review')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Mark as reviewed' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
  expect(await screen.findByRole('button', { name: 'Mark as reviewed' })).toBeTruthy()
})
