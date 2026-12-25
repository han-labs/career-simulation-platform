import { Navigate, Outlet, Route, Routes, useLocation, useOutletContext, useParams } from 'react-router-dom'
import { useEffect, useSyncExternalStore } from 'react'
import { getAccountGeneration, subscribeAccount } from '../shared/api/httpClient.js'
import AppShell from '../shared/layout/AppShell.jsx'
import AssessmentPage from '../features/assessment/pages/AssessmentPage.jsx'
import GuidancePage from '../features/guidance/pages/GuidancePage.jsx'
import LandingPage from '../features/landing/pages/LandingPage.jsx'
import SimulationAttemptPage from '../features/simulations/pages/SimulationAttemptPage.jsx'
import SimulationCatalogPage from '../features/simulations/pages/SimulationCatalogPage.jsx'
import SimulationDetailPage from '../features/simulations/pages/SimulationDetailPage.jsx'
import { coreEnabled } from '../shared/api/coreApi.js'
import VersionedAssessmentPage from '../features/assessment/pages/VersionedAssessmentPage.jsx'
import CoreSimulationPage from '../features/simulations/pages/CoreSimulationPage.jsx'
import CoreSimulationResultsPage from '../features/simulations/pages/CoreSimulationResultsPage.jsx'
import CandidateProfilePage, { SharedCandidateProfilePage } from '../features/profiles/CandidateProfilePage.jsx'
import CompanyProfilePage, { PublicCompanyProfilePage } from '../features/profiles/CompanyProfilePage.jsx'
import CoreCatalogPage from '../features/simulations/pages/CoreCatalogPage.jsx'
import EnterpriseWorkspace from '../features/enterprise/EnterpriseWorkspace.jsx'
import EnterpriseIntroPage from '../features/enterprise/EnterpriseIntroPage.jsx'
import EnterpriseAnalyticsPage from '../features/enterprise/EnterpriseAnalyticsPage.jsx'
import EnterpriseGuidePage from '../features/enterprise/EnterpriseGuidePage.jsx'
import EnterpriseLayout from '../features/enterprise/EnterpriseLayout.jsx'
import JobWizardPage from '../features/enterprise/wizard/JobWizardPage.jsx'
import ExperienceLibraryPage from '../features/enterprise/ExperienceLibraryPage.jsx'
import ExperienceDetailPage from '../features/enterprise/ExperienceDetailPage.jsx'
import { agentPlatformEnabled } from '../features/admin/agentPlatform/platformApi.js'
import KnowledgeStudioPage from '../features/admin/knowledge/KnowledgeStudioPage.jsx'
import AgentBuilderPage from '../features/admin/agents/AgentBuilderPage.jsx'
import AssignedAgentsPage from '../features/agents/AssignedAgentsPage.jsx'
import StudentAgentPage from '../features/agents/StudentAgentPage.jsx'
import AgentUsagePage from '../features/admin/agentPlatform/AgentUsagePage.jsx'
import { useI18n } from '../shared/i18n/useI18n.js'
import AdminStudioLayout from '../features/admin/agentPlatform/AdminStudioLayout.jsx'
import AdminAccessGate from '../features/admin/agentPlatform/AdminAccessGate.jsx'
import AccountPage from '../features/identity/AccountPage.jsx'
import StatusStateView from '../shared/ui/StatusStateView.jsx'

function LegacyUsageRedirect() {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: '/admin/usage', search, hash }} replace />
}

function LegacyPathRedirect({ to }) {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: to, search, hash }} replace />
}

function LegacyAssessmentRedirect() {
  const { assessmentType } = useParams()
  const { search, hash } = useLocation()
  const target = assessmentType ? `/assessment/${encodeURIComponent(assessmentType)}` : '/assessment'
  return <Navigate to={{ pathname: target, search, hash }} replace />
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }, 0);
    }
  }, [pathname, hash]);

  return null;
}

function ApplicationLayout() {
  const generation = useSyncExternalStore(subscribeAccount, getAccountGeneration)
  return (
    <>
      <ScrollToTop />
      <AppShell key={generation} />
    </>
  )
}

export function LegacySimulationRedirect({ detail = false }) {
  const { slug } = useParams()
  const { search } = useLocation()
  const path = detail ? `/simulations/${encodeURIComponent(slug)}` : '/simulations'
  return <Navigate to={`${path}${search}`} replace />
}

function EnterpriseEntry() {
  const { role, accountReady } = useOutletContext()
  const { t } = useI18n()
  if (!accountReady) return <p className="section-shell" role="status">{t('Checking your session…')}</p>
  return role === 'ENTERPRISE' ? <EnterpriseLayout><EnterpriseWorkspace /></EnterpriseLayout> : <EnterpriseIntroPage />
}

function EnterpriseShellOutlet() {
  const { role } = useOutletContext()
  return role === 'ENTERPRISE' ? <EnterpriseLayout /> : <Outlet />
}

function NotFoundPage() {
  const { t } = useI18n()
  const outlet = useOutletContext()
  const role = outlet?.role
  const isAdmin = role === 'ADMIN' || role === 'ADMINISTRATOR'
  return (
    <section className="section-shell core-flow">
      <StatusStateView
        variant="not-found"
        eyebrow="404"
        title={t('Page not found')}
        description={t('The page you requested does not exist or may have moved.')}
        primaryAction={{ label: t('Back to home'), to: '/' }}
        secondaryAction={isAdmin ? { label: t('Open Admin Studio'), to: '/admin' } : undefined}
      />
    </section>
  )
}

function App() {
  return (
    <Routes>
      <Route element={<ApplicationLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="how-it-works" element={<Navigate to="/#how-it-works" replace />} />
        <Route path="account" element={<AccountPage />} />
        {agentPlatformEnabled && <Route path="admin" element={<AdminAccessGate><AdminStudioLayout /></AdminAccessGate>}>
          <Route index element={<Navigate to="/admin/knowledge" replace />} />
          <Route path="knowledge" element={<KnowledgeStudioPage />} />
          <Route path="agents" element={<AgentBuilderPage />} />
          <Route path="usage" element={<AgentUsagePage />} />
          <Route path="ai-usage" element={<LegacyUsageRedirect />} />
        </Route>}
        {agentPlatformEnabled && <Route path="agents" element={<AssignedAgentsPage />} />}
        {agentPlatformEnabled && <Route path="agents/:agentId" element={<StudentAgentPage />} />}
        <Route path="assessment" element={coreEnabled ? <VersionedAssessmentPage /> : <AssessmentPage />} />
        <Route path="assessment/:assessmentType" element={coreEnabled ? <VersionedAssessmentPage /> : <AssessmentPage />} />
        <Route path="assessments" element={<LegacyPathRedirect to="/assessment" />} />
        <Route path="assessments/:assessmentType" element={<LegacyAssessmentRedirect />} />
        <Route path="simulations" element={coreEnabled ? <CoreCatalogPage /> : <SimulationCatalogPage />} />
        <Route path="jobs" element={<Navigate to="/simulations" replace />} />
        <Route path="simulation" element={<LegacySimulationRedirect />} />
        <Route path="simulation/:slug" element={<LegacySimulationRedirect detail />} />
        {coreEnabled && <Route path="enterprise" element={<EnterpriseEntry />} />}
        {coreEnabled && <Route element={<EnterpriseShellOutlet />}>
          <Route path="enterprise/jobs/new" element={<JobWizardPage />} />
          <Route path="enterprise/jobs/:scenarioId/edit" element={<JobWizardPage />} />
          <Route path="enterprise/experiences" element={<ExperienceLibraryPage />} />
          <Route path="enterprise/experiences/new" element={<JobWizardPage />} />
          <Route path="enterprise/experiences/:experienceId" element={<ExperienceDetailPage />} />
          <Route path="enterprise/analytics" element={<EnterpriseAnalyticsPage />} />
          <Route path="enterprise/analytics/:scenarioId" element={<EnterpriseAnalyticsPage />} />
          <Route path="enterprise/profile" element={<CompanyProfilePage />} />
          <Route path="enterprise/guide" element={<EnterpriseGuidePage />} />
        </Route>}
        {coreEnabled && <Route path="profiles/:key" element={<SharedCandidateProfilePage />} />}
        {coreEnabled && <Route path="companies/:id" element={<PublicCompanyProfilePage />} />}
        <Route path="simulations/:slug" element={coreEnabled ? <CoreSimulationPage /> : <SimulationDetailPage />} />
        {coreEnabled && <Route path="simulations/:slug/results" element={<CoreSimulationResultsPage />} />}
        <Route
          path="simulations/:slug/attempt"
          element={coreEnabled ? <CoreSimulationPage /> : <SimulationAttemptPage />}
        />
        <Route path="dashboard" element={coreEnabled ? <CandidateProfilePage /> : <GuidancePage />} />
        <Route path="profile" element={<LegacyPathRedirect to="/dashboard" />} />
        <Route path="guidance" element={<GuidancePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default App
