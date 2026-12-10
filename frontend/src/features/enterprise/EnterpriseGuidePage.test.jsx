// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import EnterpriseLayout from './EnterpriseLayout.jsx'
import EnterpriseGuidePage from './EnterpriseGuidePage.jsx'

afterEach(() => cleanup())

function renderGuide(locale = 'en') {
  return render(
    <MemoryRouter initialEntries={['/enterprise/guide']}>
      <I18nProvider initialLocale={locale}>
        <Routes>
          <Route path="/enterprise/guide" element={<EnterpriseLayout><EnterpriseGuidePage /></EnterpriseLayout>} />
          <Route path="/enterprise/jobs/new" element={<h1>Job Wizard</h1>} />
          <Route path="/enterprise/analytics" element={<h1>Candidates & evaluation Target</h1>} />
          <Route path="/enterprise/profile" element={<h1>Company Profile Target</h1>} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  )
}

it('renders Employer Guide with interactive toggles and Expand all / Collapse all in English and Vietnamese', () => {
  renderGuide('en')
  expect(screen.getByRole('heading', { name: 'Employer Guide' })).toBeTruthy()
  const toggles = screen.getAllByRole('button', { name: /^[1-5]\./ })
  expect(toggles).toHaveLength(5)
  expect(toggles[0].getAttribute('aria-expanded')).toBe('true')
  expect(toggles[1].getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(toggles[1])
  expect(toggles[1].getAttribute('aria-expanded')).toBe('true')

  fireEvent.click(screen.getByRole('button', { name: 'Expand all' }))
  expect(toggles.every(btn => btn.getAttribute('aria-expanded') === 'true')).toBe(true)

  fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }))
  expect(toggles.every(btn => btn.getAttribute('aria-expanded') === 'false')).toBe(true)

  const analyticsLinks = screen.getAllByRole('link', { name: /Candidates & evaluation/ })
  expect(analyticsLinks.some(link => link.getAttribute('href') === '/enterprise/analytics')).toBe(true)
  cleanup()

  renderGuide('vi')
  expect(screen.getByRole('heading', { name: 'Hướng dẫn Doanh nghiệp' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Mở tất cả' })).toBeTruthy()
  expect(screen.getAllByRole('link', { name: /Ứng viên & Đánh giá/ }).length).toBeGreaterThanOrEqual(1)
})
