// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { Link, MemoryRouter, Route, Routes, useLocation, useOutletContext } from 'react-router-dom'
import I18nProvider from '../i18n/I18nProvider.jsx'
import AppShell from './AppShell.jsx'
import AssignedAgentsPage from '../../features/agents/AssignedAgentsPage.jsx'
import StudentAgentPage from '../../features/agents/StudentAgentPage.jsx'
import { streamExecution } from '../../features/agents/studentAgentApi.js'
import { apiRequest, getAccountGeneration, invalidateAccount, subscribeAccount } from '../api/httpClient.js'
import { coreEnabled } from '../api/coreApi.js'

vi.mock('../../features/admin/agentPlatform/platformApi.js',()=>({agentPlatformEnabled:true}))
vi.mock('../../features/agents/studentAgentApi.js',async original=>({...await original(),streamExecution:vi.fn()}))
vi.mock('../api/httpClient.js', async original => ({ ...await original(), apiRequest: vi.fn() }))
beforeEach(() => { vi.clearAllMocks(); localStorage.clear() })
afterEach(cleanup)
function Shell() {
  const generation = useSyncExternalStore(subscribeAccount, getAccountGeneration)
  return <AppShell key={generation} />
}
function Destination() { return <h1>{useLocation().pathname}</h1> }
function SimulationDestination() {
  const { openStudentAgent } = useOutletContext()
  return <>
    <Destination />
    {openStudentAgent && <button onClick={() => openStudentAgent()}>Open task guidance</button>}
    <Link to="/simulations/demo?enrollment=42">Enter enrolled task</Link>
    <Link to="/simulations/demo/results?enrollment=42">View completion results</Link>
  </>
}
function page(path = '/assessment') {
  return render(<I18nProvider><MemoryRouter initialEntries={[path]}><Routes><Route element={<Shell />}>
    <Route path="/agents" element={<AssignedAgentsPage/>}/><Route path="/agents/:agentId" element={<StudentAgentPage/>}/>{['/', '/assessment', '/simulations', '/guidance', '/dashboard', '/enterprise', '/enterprise/guide', '/admin', '/account'].map(route => <Route key={route} path={route} element={<Destination />} />)}
    {['/simulations/demo', '/simulations/demo/attempt', '/simulations/demo/results'].map(route => <Route key={route} path={route} element={<SimulationDestination />} />)}
  </Route></Routes></MemoryRouter></I18nProvider>)
}

async function openAccountMenu() {
  const trigger = await screen.findByRole('button', { name: /^(Account menu|Menu tài khoản)$/ })
  fireEvent.click(trigger)
  return trigger
}

it.each(['/admin','/account','/simulations'])('always returns Home through the JobVibe logo from %s', async path => {
  apiRequest.mockResolvedValue({ id:'7', role:'ADMIN' })
  page(path)
  const logo=screen.getByRole('link',{name:'JobVibe home'})
  expect(logo.getAttribute('href')).toBe('/')
  fireEvent.click(logo)
  expect(await screen.findByRole('heading',{name:'/'})).toBeTruthy()
})

it.each(['STUDENT', 'ENTERPRISE', 'ADMIN'])('uses the server role for navigation, puts How it works last, and exposes role links in the Account Avatar Dropdown for %s', async role => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/auth/providers') return { localWorkspace: false }
    if (path === '/v2/agents') return [{ id: 'a1', name: 'Jobi Coach', runtimeAvailable: true }]
    return { id: '7', role, displayName: 'Test User', email: 'user@example.test' }
  })
  page()
  const trigger = await openAccountMenu()
  expect(trigger.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
  expect(Boolean(screen.queryByRole('link', { name: 'Admin studio' }))).toBe(role === 'ADMIN')
  for (const name of ['Home', 'Career quizzes', 'Jobs']) expect(within(document.querySelector('header')).getByRole('link', { name })).toBeTruthy()

  const siteNav = within(screen.getByRole('navigation', { name: 'Main navigation' }))
  const headerLinks = siteNav.getAllByRole('link').map(link => link.textContent)
  expect(headerLinks.at(-1)).toBe('How it works')
  expect(headerLinks.indexOf('Jobs')).toBeLessThan(headerLinks.indexOf('Career quizzes'))

  if (coreEnabled) {
    expect(siteNav.queryByRole('link', { name: 'For enterprise' })).toBeNull()
    expect(Boolean(siteNav.queryByRole('link', { name: 'Enterprise workspace' }))).toBe(role === 'ENTERPRISE')
  }

  const menuRegion = screen.getByRole('region', { name: 'Account menu' })
  if (role === 'STUDENT') {
    expect(within(menuRegion).getByRole('link', { name: 'My profile' }).getAttribute('href')).toBe('/dashboard')
    expect(within(menuRegion).getByRole('link', { name: 'Saved & Following' }).getAttribute('href')).toBe('/dashboard?tab=saved')
    expect(within(menuRegion).getByRole('button', { name: 'Jobi Memory' })).toBeTruthy()
  } else if (role === 'ENTERPRISE') {
    expect(within(menuRegion).getByRole('link', { name: 'Candidates & evaluation' }).getAttribute('href')).toBe('/enterprise/analytics')
    expect(within(menuRegion).queryByRole('link', { name: 'Explore Library' })).toBeNull()
    expect(within(menuRegion).getByRole('link', { name: 'Employer Guide' }).getAttribute('href')).toBe('/enterprise/guide')
  } else {
    expect(within(menuRegion).getByRole('link', { name: 'Admin Studio' }).getAttribute('href')).toBe('/admin')
  }

  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('region', { name: 'Account menu' })).toBeNull()
  expect(document.activeElement).toBe(trigger)
  expect(document.querySelector('a[href="/admin/assessments"], .syn-widget, .syn-launcher')).toBeNull()
})

it('hides Jobi Memory inside Account Avatar Dropdown when no published Student Agent is assigned', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/auth/providers') return { localWorkspace: false }
    if (path === '/v2/agents') return []
    return { id: '7', role: 'STUDENT', displayName: 'No Agent Student' }
  })
  page('/')
  await waitFor(() => expect(apiRequest.mock.calls.some(([p]) => p === '/v2/agents')).toBe(true))
  await openAccountMenu()
  const menuRegion = screen.getByRole('region', { name: 'Account menu' })
  expect(within(menuRegion).queryByRole('button', { name: 'Jobi Memory' })).toBeNull()
})

it('never exposes privileged navigation while anonymous or when session lookup fails', async () => {
  apiRequest.mockRejectedValue(Object.assign(new Error('Sign in is required.'), { status: 401 }))
  page()
  await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('link', { name: 'Admin studio' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Account menu' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
  expect(within(document.querySelector('header')).queryByRole('link', { name: coreEnabled ? 'My profile' : 'Dashboard', exact: true })).toBeNull()
})

it.each(['/assessment', '/enterprise', '/admin'])('logs out through the existing API, isolates account state and returns to Home from %s', async path => {
  let signedIn = true
  apiRequest.mockImplementation(async (url, options) => {
    if (url === '/v2/auth/logout') {
      expect(options.method).toBe('POST')
      signedIn = false; invalidateAccount(); return { loggedOut: true }
    }
    if (!signedIn) throw Object.assign(new Error('Unauthorized'), { status: 401 })
    return { id: '7', role: path === '/admin' ? 'ADMIN' : path === '/enterprise' ? 'ENTERPRISE' : 'STUDENT' }
  })
  const before = getAccountGeneration()
  page(path)
  await openAccountMenu()
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await screen.findByRole('heading', { name: '/' })
  expect(getAccountGeneration()).toBeGreaterThan(before)
  expect(screen.queryByRole('button', { name: 'Account menu' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
  expect(apiRequest).toHaveBeenCalledWith('/v2/auth/logout', expect.objectContaining({ method: 'POST', body: '{}' }))
})

it('blocks duplicate logout and preserves the session on failure so retry remains possible', async () => {
  let fail
  apiRequest.mockImplementation(url => url === '/v2/auth/logout' ? new Promise((_, reject) => { fail = reject }) : Promise.resolve({ id: '7', role: 'STUDENT' }))
  page()
  await openAccountMenu()
  const button = screen.getByRole('button', { name: 'Sign out' })
  fireEvent.click(button)
  // Trigger closed on click; reopen to confirm retry/alert protection and zero duplicate POSTs
  expect(apiRequest.mock.calls.filter(([url]) => url === '/v2/auth/logout')).toHaveLength(1)
  await openAccountMenu()
  expect(screen.getByRole('button', { name: 'Sign out' }).disabled).toBe(true)
  fail(new Error('The platform is not reachable. Please try again shortly.'))
  await screen.findByRole('alert')
  expect(screen.getByRole('button', { name: 'Sign out' }).disabled).toBe(false)
  expect(screen.getByRole('heading', { name: '/assessment' })).toBeTruthy()
})

it('preserves simulation catalogue/detail/results navigation and hides top outer breadcrumb on enterprise workspace routes', async () => {
  apiRequest.mockResolvedValue({ id: '7', role: 'STUDENT' })
  page('/simulations/demo/results')
  await openAccountMenu()
  const breadcrumb = within(screen.getByRole('navigation', { name: 'Breadcrumb' }))
  expect(breadcrumb.getByRole('link', { name: 'Home' }).getAttribute('href')).toBe('/')
  expect(breadcrumb.getByRole('link', { name: 'Job details' }).getAttribute('href')).toBe('/simulations/demo')
  expect(breadcrumb.getByText('Results').getAttribute('aria-current')).toBe('page')
  fireEvent.click(breadcrumb.getByRole('link', { name: 'Jobs' }))
  expect(await screen.findByRole('heading', { name: '/simulations' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Admin studio' })).toBeNull()
})

it('labels local workspace and never offers misleading logout or posts logout',async()=>{
 apiRequest.mockImplementation(path=>Promise.resolve(path==='/v2/auth/providers'?{google:false,localWorkspace:true}:{id:'7',role:'ADMIN'}))
 page('/admin');await screen.findByText('Local demo');expect(screen.queryByRole('button',{name:'Sign out'})).toBeNull();expect(screen.getByText('Local demo').getAttribute('title')).toContain('LOCAL_DEMO_MODE');expect(apiRequest.mock.calls.some(([path])=>path==='/v2/auth/logout')).toBe(false)
})

it('keeps mobile navigation controls and returns focus to its trigger on Escape', async () => {
  apiRequest.mockRejectedValue(Object.assign(new Error('Sign in is required.'), { status: 401 }))
  page('/')
  const trigger = screen.getByRole('button', { name: 'Open menu' })
  fireEvent.click(trigger)
  expect(trigger.getAttribute('aria-expanded')).toBe('true')
  expect(document.getElementById(trigger.getAttribute('aria-controls')).classList.contains('site-nav--open')).toBe(true)
  const guidance = within(document.querySelector('header')).getByRole('link', { name: 'Home' })
  guidance.focus()
  fireEvent.keyDown(guidance, { key: 'Escape' })
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger)
  fireEvent.click(trigger)
  fireEvent.click(guidance)
  await screen.findByRole('heading', { name: '/' })
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
})

it.each(['STUDENT','ADMIN','ENTERPRISE',null])('renders the global Agent launcher only for authenticated STUDENT, role=%s', async role=>{
 apiRequest.mockImplementation(async path=>{
  if(path==='/v2/auth/providers')return {localWorkspace:false}
  if(path==='/v2/me'){if(!role)throw new Error('Unauthorized');return {id:'7',role}}
  if(path==='/v2/agents')return [{id:'a1',name:'Career Explorer',runtimeAvailable:true}]
  if(path==='/v2/me/notifications')return { items: [], unreadCount: 0 }
  throw new Error('Unexpected route')
 });page('/');await waitFor(()=>expect(apiRequest.mock.calls.some(([p])=>p==='/v2/me')).toBe(true))
 if(role==='STUDENT'){const launcher=await screen.findByRole('button',{name:'Career Agent'});expect(launcher.textContent).toBe('');expect(launcher.querySelectorAll('svg.jobi-mascot')).toHaveLength(1)}
 else expect(screen.queryByRole('button',{name:'Career Agent'})).toBeNull()
})
it('safely hides the launcher when no published Agent is active',async()=>{
 apiRequest.mockImplementation(async path=>path==='/v2/agents'?[]:path==='/v2/auth/providers'?{localWorkspace:false}:{id:'7',role:'STUDENT'})
 page('/');await waitFor(()=>expect(apiRequest.mock.calls.some(([p])=>p==='/v2/agents')).toBe(true));expect(screen.queryByRole('button',{name:'Career Agent'})).toBeNull()
})
it.each(['/simulations/demo/attempt', '/simulations/demo?enrollment=42'])('hides Agent entry points on attempt routes at %s', async path => {
  if (!coreEnabled && path.includes('?')) return
  apiRequest.mockImplementation(async path => path === '/v2/agents' ? [{ id: 'a1', name: 'Career Explorer', runtimeAvailable: true }] : { id: '7', role: 'STUDENT' })
  page(path)
  await openAccountMenu()
  expect(screen.queryByRole('button', { name: 'Career Agent' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Open task guidance' })).toBeNull()
  expect(apiRequest.mock.calls.some(([p]) => p === '/v2/agents')).toBe(false)
})

it('closes existing Agent guidance in an enrolled task and restores only the launcher on results', async () => {
  if (!coreEnabled) return
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/agents') return [{ id: 'a1', name: 'Career Explorer', runtimeAvailable: true }]
    if (path.startsWith('/v2/agent-sessions?')) return [{ id: 's1', configurationVersion: 1 }]
    if (path === '/v2/agent-sessions/s1') return { id: 's1', agentName: 'Career Explorer', configurationVersion: 1 }
    if (path.endsWith('/interactions')) return []
    return { id: '7', role: 'STUDENT' }
  })
  page('/simulations/demo')
  fireEvent.click(await screen.findByRole('button', { name: 'Career Agent' }))
  await screen.findByRole('heading', { name: 'Career Explorer' })
  fireEvent.click(screen.getByRole('link', { name: 'Enter enrolled task' }))
  expect(screen.queryByRole('dialog', { name: 'Career Agent' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Career Agent' })).toBeNull()
  expect(document.getElementById('student-agent-popup')).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: 'View completion results' }))
  expect(await screen.findByRole('button', { name: 'Career Agent' })).toBeTruthy()
  expect(screen.queryByRole('dialog', { name: 'Career Agent' })).toBeNull()
})
it('shares one live popup with the Agent route; closing, locale change and reopening never repost or reconnect twice',async()=>{
 let release;const run={id:'active-run',status:'RUNNING'}
 apiRequest.mockImplementation(async(path,options={})=>{
  if(path==='/v2/auth/providers')return {localWorkspace:false}
  if(path==='/v2/me')return {id:'7',role:'STUDENT'}
  if(path==='/v2/agents')return [{id:'a1',name:'Career Explorer',runtimeAvailable:true}]
  if(path.startsWith('/v2/agent-sessions?'))return [{id:'s1',title:'Existing conversation',configurationVersion:1}]
  if(path==='/v2/agent-sessions/s1')return {id:'s1',agentName:'Configured Coach',title:'Existing conversation',configurationVersion:1}
  if(path.endsWith('/interactions'))return []
  if(path.endsWith('/messages')){expect(options.method).toBe('POST');return run}
  if(path.endsWith('/active-run'))return run
  if(path==='/v2/me/notifications')return { items: [], unreadCount: 0 }
  throw new Error('Unexpected route '+path)
 })
 streamExecution.mockImplementation(()=>new Promise(resolve=>{release=resolve}))
 page('/agents/a1?session=s1');await screen.findByRole('heading',{name:'Configured Coach'})
 expect(screen.getAllByRole('dialog',{name:'Career Agent'})).toHaveLength(1)
 fireEvent.change(screen.getByLabelText('Message to Agent'),{target:{value:'My question'}});fireEvent.keyDown(screen.getByLabelText('Message to Agent'),{key:'Enter'})
 await waitFor(()=>expect(streamExecution).toHaveBeenCalledTimes(1))
 const signal=streamExecution.mock.calls[0][1].signal
 fireEvent.click(screen.getByRole('button',{name:'Expand'}));expect(document.querySelector('.student-agent-popup--expanded')).toBeTruthy()
 fireEvent.click(screen.getByRole('button',{name:'Close',exact:true}));expect(signal.aborted).toBe(false);expect(screen.queryByRole('dialog',{name:'Career Agent'})).toBeNull()
 fireEvent.click(screen.getByRole('button',{name:'Career Agent'}));expect(screen.getByLabelText('Message to Agent').value).toBe('')
 const popup=document.getElementById('student-agent-popup')
 fireEvent.click(screen.getByRole('button',{name:'Career Agent'}))
 expect(popup.dataset.state).toBe('closed');expect(popup.getAttribute('aria-hidden')).toBe('true');expect(popup.hasAttribute('inert')).toBe(true)
 expect(screen.queryByRole('dialog',{name:'Career Agent'})).toBeNull();expect(signal.aborted).toBe(false)
 fireEvent.click(screen.getByRole('button',{name:'Career Agent'}))
 expect(document.getElementById('student-agent-popup')).toBe(popup);expect(popup.dataset.state).toBe('open')
 fireEvent.click(screen.getByRole('button',{name:'Switch to Vietnamese'}))
 await screen.findByRole('button',{name:'Lịch sử'});expect(streamExecution).toHaveBeenCalledTimes(1)
 expect(apiRequest.mock.calls.filter(([p])=>p.endsWith('/messages'))).toHaveLength(1);expect(apiRequest.mock.calls.some(([p])=>p.endsWith('/cancel'))).toBe(false)
 release()
})

it('keeps compact Vietnamese navigation between the logo and right-aligned actions, including footer links', async () => {
 apiRequest.mockResolvedValue({ id:'7',role:'STUDENT' });page('/')
 await openAccountMenu()
 fireEvent.click(screen.getByRole('button',{name:'Switch to Vietnamese'}))
 const header=document.querySelector('.site-header__inner'),nav=header.querySelector('.site-nav'),actions=header.querySelector('.header-actions')
 expect([...header.children]).toEqual([header.querySelector('.brand-link'),nav,actions])
 expect(within(nav).getByRole('link',{name:'Việc làm',exact:true}).getAttribute('href')).toBe('/simulations')
 expect(within(nav).getByRole('link',{name:'Trắc nghiệm hướng nghiệp',exact:true})).toBeTruthy()
 expect(within(nav).getAllByRole('link').at(-1).textContent).toBe('Cách sử dụng')
 expect(actions.contains(screen.getByRole('button',{name:'Chuyển sang tiếng Anh'}))).toBe(true)
 expect(actions.contains(screen.getByRole('button',{name:'Menu tài khoản'}))).toBe(true)
 expect(document.querySelector('.site-footer a[href="/simulations"]')).toBeTruthy()
})

it('renders NotificationBell for STUDENT with unread badge, marks all read, and closes on Escape', async () => {
  apiRequest.mockImplementation(async (path, options = {}) => {
    if (path === '/v2/auth/providers') return { localWorkspace: false }
    if (path === '/v2/me') return { id: '7', role: 'STUDENT', displayName: 'Minh Anh' }
    if (path === '/v2/agents') return []
    if (path === '/v2/me/notifications' && !options?.method) {
      return {
        unreadCount: 2,
        items: [
          {
            id: 'n1',
            kind: 'APPLICATION_INVITE',
            title: 'Round 1 Technical Chat',
            companyName: 'TechNova Corp',
            jobTitle: 'Backend Java Engineer',
            body: 'We would love to invite you for an interview.',
            emailDeliveryStatus: 'SENT',
            createdAt: '2026-12-09T09:00:00Z',
            readAt: null,
          },
          {
            id: 'n2',
            kind: 'APPLICATION_REJECT',
            title: 'Application update',
            companyName: 'FinPulse',
            jobTitle: 'QA Engineer',
            body: 'Thank you for applying.',
            emailDeliveryStatus: 'IN_APP_ONLY',
            createdAt: '2026-12-08T09:00:00Z',
            readAt: null,
          },
        ],
      }
    }
    if (path === '/v2/me/notifications/n1/read' && options?.method === 'POST') return { ok: true }
    if (path === '/v2/me/notifications/read-all' && options?.method === 'POST') return { ok: true }
    return {}
  })

  page('/')
  const bell = await screen.findByRole('button', { name: 'Notifications' })
  await waitFor(() => expect(within(bell).getByText('2')).toBeTruthy())

  fireEvent.click(bell)
  const popover = await screen.findByRole('dialog', { name: 'Notifications' })
  expect(within(popover).getByText(/Backend Java Engineer.*TechNova Corp/)).toBeTruthy()
  expect(within(popover).getByText('Round 1 Technical Chat').className).toContain('notif-bell-pill--invited')
  expect(within(popover).getByText('Application update').className).toContain('notif-bell-pill--closed')
  expect(within(popover).getByText('Email sent')).toBeTruthy()

  fireEvent.click(within(popover).getByRole('button', { name: 'Mark all read' }))
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('/v2/me/notifications/read-all', { method: 'POST' }))
  expect(within(bell).queryByText('2')).toBeNull()

  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull()
})

it('does not render duplicate Admin Studio header pill outside account dropdown on /admin routes', async () => {
  apiRequest.mockResolvedValue({ id: '1', role: 'ADMIN', displayName: 'Admin User' })
  page('/admin')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Account menu' })).toBeTruthy())
  expect(document.querySelector('header .admin-header-label')).toBeNull()
})
