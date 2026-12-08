import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { command } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import WizardStepDetails from './WizardStepDetails.jsx'
import WizardStepExperience from './WizardStepExperience.jsx'
import WizardStepQuiz from './WizardStepQuiz.jsx'
import WizardStepPreview from './WizardStepPreview.jsx'
import {
  buildScenarioDraftPayload,
  createBlankWizardState,
  slugify,
  validateStep1,
  validateStep2,
  validateStep3,
  versionToWizardState,
} from './wizardUtils.js'
import './jobWizard.css'

export default function JobWizardPage() {
  const { t } = useI18n()
  const { scenarioId } = useParams()
  const [searchParams] = useSearchParams()
  const requestedVersionId = searchParams.get('version')

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [me, setMe] = useState(null)
  const [libraryVersions, setLibraryVersions] = useState([])
  const [editingVersion, setEditingVersion] = useState(null)
  const [wizardState, setWizardState] = useState(() => createBlankWizardState())
  const [publishedInfo, setPublishedInfo] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      apiRequest('/v2/me', { signal: controller.signal }),
      apiRequest('/v2/enterprise/scenario-versions', { signal: controller.signal }),
    ])
      .then(([user, versions]) => {
        if (controller.signal.aborted) return
        setMe(user)
        const list = Array.isArray(versions) ? versions : []
        setLibraryVersions(list)
        if (requestedVersionId || scenarioId) {
          const match =
            (requestedVersionId && list.find(v => v.id === requestedVersionId)) ||
            list.find(v => v.scenarioId === scenarioId && v.status === 'DRAFT') ||
            list.find(v => v.scenarioId === scenarioId)
          if (match) {
            setEditingVersion(match)
            setWizardState(versionToWizardState(match))
          }
        }
      })
      .catch(failure => {
        if (!controller.signal.aborted) {
          setError(failure.message || t('Could not load job wizard.'))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [requestedVersionId, scenarioId, t])

  async function persistDraft(forPublish = false) {
    setBusy(true)
    setError('')
    setSaveNotice('')
    try {
      const needsResetIds = !editingVersion || editingVersion.status !== 'DRAFT'
      const payload = buildScenarioDraftPayload(
        forPublish ? { ...wizardState, provenanceReviewed: true } : wizardState,
        me?.id,
        { resetTaskIds: needsResetIds },
      )
      let saved
      if (!editingVersion) {
        let slug = wizardState.slug?.trim() || slugify(wizardState.targetRole)
        if (!wizardState.slugTouched && libraryVersions.some(v => v.slug === slug)) {
          slug = `${slug}-${Date.now().toString(36).slice(-4)}`
        }
        saved = await command('/v2/enterprise/scenarios', { slug, draft: payload })
      } else if (editingVersion.status === 'DRAFT') {
        saved = await command(
          `/v2/enterprise/scenario-versions/${editingVersion.id}`,
          payload,
          editingVersion.revision,
          'PUT',
        )
      } else {
        const cloned = await command(
          `/v2/enterprise/scenarios/${editingVersion.scenarioId}/versions`,
          { sourceVersionId: editingVersion.id },
        )
        saved = await command(
          `/v2/enterprise/scenario-versions/${cloned.id}`,
          payload,
          cloned.revision,
          'PUT',
        )
      }
      setEditingVersion(saved)
      setSaveNotice(t('Draft saved.'))
      return saved
    } catch (failure) {
      setError(failure.message || t('Could not save draft.'))
      return null
    } finally {
      setBusy(false)
    }
  }

  async function handlePublish() {
    const saved = await persistDraft(true)
    if (!saved) return
    setBusy(true)
    setError('')
    try {
      const published = await command(
        `/v2/enterprise/scenario-versions/${saved.id}/publish`,
        {},
        saved.revision,
      )
      if (published.availabilityStatus !== 'AVAILABLE') {
        await command(
          `/v2/enterprise/scenarios/${published.scenarioId}/availability`,
          { status: 'AVAILABLE' },
          published.scenarioRevision,
        )
      }
      setPublishedInfo({
        scenarioId: published.scenarioId,
        slug: published.slug || saved.slug || editingVersion?.slug || wizardState.slug?.trim() || slugify(wizardState.targetRole),
      })
    } catch (failure) {
      setError(failure.message || t('Could not publish job post.'))
    } finally {
      setBusy(false)
    }
  }

  const step1Check = validateStep1(wizardState)
  const step2Check = validateStep2(wizardState)
  const step3Check = validateStep3(wizardState)
  const includeExp = wizardState.includeExperience !== false

  const visibleSteps = includeExp
    ? [
        { id: 1, badge: 1, label: t('1. Job details (JD)') },
        { id: 2, badge: 2, label: t('2. Job experience & Rubric') },
        { id: 3, badge: 3, label: t('3. Quick screening quiz') },
        { id: 4, badge: 4, label: t('4. Preview & publish') },
      ]
    : [
        { id: 1, badge: 1, label: t('1. Job details (JD)') },
        { id: 4, badge: 2, label: t('Preview & publish') },
      ]

  function canAccessStep(targetStep) {
    if (publishedInfo) return false
    if (targetStep === 1) return true
    if (!includeExp) return targetStep === 4 && step1Check.valid
    if (targetStep === 2) return step1Check.valid
    if (targetStep === 3) return step1Check.valid && step2Check.valid
    if (targetStep === 4) return step1Check.valid && step2Check.valid && step3Check.valid
    return false
  }

  return (
    <section className="cs-ui wizard-page" aria-label={t('Create job from JD')}>
      <header className="wizard-header">
        <Link className="back-link" to="/enterprise">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('Recruitment management')}</span>
        </Link>
        <h1 style={{ marginTop: 8 }}>
          {editingVersion ? t('Edit job post & experience') : t('Create job from JD')}
        </h1>
      </header>

      <nav className="wizard-stepper" aria-label={t('Wizard steps')}>
        {visibleSteps.map(item => {
          const isActive = step === item.id
          const isDone = step > item.id || Boolean(publishedInfo)
          const accessible = canAccessStep(item.id)
          return (
            <button
              key={item.id}
              type="button"
              className={`wizard-step-item ${isActive ? 'wizard-step-item--active' : ''} ${isDone ? 'wizard-step-item--done' : ''}`}
              disabled={!accessible}
              onClick={() => { if (accessible) setStep(item.id) }}
            >
              <span className="wizard-step-badge">{item.badge}</span>
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {error && (
        <div role="alert" className="wizard-warning-box">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{t(error)}</span>
        </div>
      )}

      {saveNotice && !error && (
        <div role="status" className="wizard-info-box">{saveNotice}</div>
      )}

      {loading ? (
        <div className="wizard-card" role="status">{t('Loading job wizard...')}</div>
      ) : (
        <>
          {step === 1 && (
            <WizardStepDetails
              state={wizardState}
              validation={step1Check}
              busy={busy}
              onChange={setWizardState}
              onSaveDraft={() => persistDraft(false)}
              onContinue={() => {
                if (step1Check.valid) setStep(includeExp ? 2 : 4)
              }}
            />
          )}
          {step === 2 && includeExp && (
            <WizardStepExperience
              state={wizardState}
              validation={step2Check}
              libraryVersions={libraryVersions}
              busy={busy}
              onChange={setWizardState}
              onEditJd={() => setStep(1)}
              onBack={() => setStep(1)}
              onSaveDraft={() => persistDraft(false)}
              onContinue={() => {
                if (step2Check.valid) setStep(3)
              }}
            />
          )}
          {step === 3 && includeExp && (
            <WizardStepQuiz
              state={wizardState}
              onChange={patch => setWizardState(prev => ({ ...prev, ...patch }))}
              stepError={!step3Check.valid ? step3Check.errors[0] : ''}
              onBack={() => setStep(2)}
              onNext={() => {
                if (step3Check.valid) setStep(4)
              }}
            />
          )}
          {step === 4 && (
            <WizardStepPreview
              state={wizardState}
              publishedInfo={publishedInfo}
              busy={busy}
              onChange={setWizardState}
              onBack={() => setStep(includeExp ? 3 : 1)}
              onPublish={handlePublish}
            />
          )}
        </>
      )}
    </section>
  )
}
