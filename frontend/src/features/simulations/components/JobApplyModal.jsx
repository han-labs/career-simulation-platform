import { useState } from 'react'
import { ArrowRight, Clock3, ShieldCheck, Sparkles, Upload } from 'lucide-react'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { command } from '../../../shared/api/coreApi.js'
import { cvLibrary } from '../../profiles/profileApi.js'
import { formatExploreHours } from '../utils/jobPresentation.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Dialog from '../../../shared/ui/Dialog.jsx'
import Button from '../../../shared/ui/Button.jsx'

export default function JobApplyModal({
  open,
  catalog,
  metadata,
  user,
  initialProfile,
  initialCvs,
  existingEnrollment = null,
  isResubmit = false,
  busy,
  onClose,
  onStartExperience,
  onSaveForLater,
}) {
  const { t, locale } = useI18n()
  const [step, setStep] = useState(1)
  const [cvs, setCvs] = useState(initialCvs || [])
  const [selectedCvId, setSelectedCvId] = useState(() => (initialCvs?.find(c => c.defaultCv) ?? initialCvs?.[0])?.id || '')
  const [fullName, setFullName] = useState(
    existingEnrollment?.applicantName || initialProfile?.displayName || user?.displayName || user?.fullName || '',
  )
  const [email, setEmail] = useState(
    existingEnrollment?.applicantEmail || user?.email || initialProfile?.details?.contactEmail || '',
  )
  const [phone, setPhone] = useState(
    existingEnrollment?.applicantPhone || initialProfile?.details?.phone || '',
  )
  const [noteToHr, setNoteToHr] = useState('')
  const [consentAccepted, setConsentAccepted] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [fieldError, setFieldError] = useState('')

  if (!open) return null

  function buildPayload() {
    const payload = {
      cvId: selectedCvId || null,
      applicantName: fullName.trim(),
      applicantEmail: email.trim(),
      applicantPhone: phone.trim(),
      recruitmentConsentAccepted: Boolean(consentAccepted),
    }
    if (noteToHr.trim()) payload.applicantNote = noteToHr.trim()
    if (isResubmit) payload.resubmit = true
    return payload
  }

  function validateStepOne() {
    if (!fullName.trim()) {
      setFieldError('Please enter your full name.')
      return false
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError('Please enter a valid email address.')
      return false
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setFieldError('Please enter a valid phone number.')
      return false
    }
    if (isCvOnly && !selectedCvId) {
      setFieldError('Please choose or upload a PDF CV.')
      return false
    }
    if (!consentAccepted) {
      setFieldError('Please confirm sharing consent before submitting your application.')
      return false
    }
    setFieldError('')
    return true
  }

  const practicalCount = (catalog?.taskOutline || []).filter(tk => tk.taskType !== 'SCREENING_QUIZ').length || 1
  const hasQuiz = (catalog?.taskOutline || []).some(tk => tk.taskType === 'SCREENING_QUIZ')
  const restricted = metadata?.researchAllowed === false
  const targetRole = metadata?.targetRole || metadata?.title || ''
  const companyName = catalog?.enterpriseName || ''
  const isCvOnly = metadata?.experienceMode === 'CV_ONLY' || catalog?.metadata?.experienceMode === 'CV_ONLY' || catalog?.experienceMode === 'CV_ONLY'

  async function handleUploadCv(file) {
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError(t('Use a PDF for your CV.'))
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      const body = new FormData()
      body.set('file', file)
      const asset = await apiRequest('/v2/files', { method: 'POST', body })
      const created = await command(cvLibrary, {
        title: file.name.replace(/\.pdf$/i, ''),
        fileId: asset.id,
        defaultCv: cvs.length === 0,
      })
      const nextList = [...cvs, created]
      setCvs(nextList)
      setSelectedCvId(created.id)
    } catch (failure) {
      setUploadError(failure.message || t('Could not upload CV.'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <Dialog
      title={step === 1 ? t('Application details') : t('Ready for Job Explore')}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      {step === 1 ? (
        <div style={{ display: 'grid', gap: 16 }}>
          {isResubmit && (
            <div className="wizard-info-box" style={{ background: '#eff6ff', borderColor: '#bfdbfe', color: '#1e3a8a' }}>
              <strong>{t('Re-applying for this position')}</strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
                {t('Your previous submission stays recorded. Starting again creates a new attempt marked Re-applied for HR.')}
              </p>
            </div>
          )}

          {fieldError && (
            <p role="alert" style={{ color: '#991b1b', margin: 0, fontWeight: 600 }}>
              {t(fieldError)}
            </p>
          )}

          <div>
            <strong style={{ display: 'block', marginBottom: 8 }}>{t('Choose your CV')}</strong>
            {cvs.length > 0 ? (
              <div className="apply-cv-list" role="radiogroup" aria-label={t('CV to attach')}>
                {cvs.map(cv => (
                  <label
                    key={cv.id}
                    className={`apply-cv-option ${selectedCvId === cv.id ? 'apply-cv-option--selected' : ''}`}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input
                        type="radio"
                        name="selected-cv"
                        checked={selectedCvId === cv.id}
                        onChange={() => setSelectedCvId(cv.id)}
                      />
                      <span>{cv.title}</span>
                    </span>
                    {cv.defaultCv && <span className="job-detail-pill">{t('Default CV')}</span>}
                  </label>
                ))}
              </div>
            ) : (
              <p className="profile-muted" style={{ margin: '0 0 8px' }}>
                {t('No CV in your profile yet. Upload a PDF CV to attach.')}
              </p>
            )}

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 10, cursor: 'pointer', color: '#0072bd', fontWeight: 600 }}>
              <Upload size={16} aria-hidden="true" />
              <span>{uploading ? t('Uploading CV...') : t('Upload new PDF CV')}</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={uploading}
                style={{ display: 'none' }}
                onChange={e => handleUploadCv(e.target.files?.[0])}
              />
            </label>
            {uploadError && <p role="alert" style={{ color: '#991b1b', margin: '6px 0 0' }}>{uploadError}</p>}
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <label className="cs-field">
              <span>{t('Full name')} *</span>
              <input
                required
                value={fullName}
                onChange={e => { setFullName(e.target.value); setFieldError('') }}
              />
            </label>
            <label className="cs-field">
              <span>{t('Email')} *</span>
              <input
                type="email"
                required
                value={email}
                onChange={e => { setEmail(e.target.value); setFieldError('') }}
              />
            </label>
            <label className="cs-field">
              <span>{t('Phone number')} *</span>
              <input
                type="tel"
                required
                maxLength={40}
                placeholder="0901 234 567"
                value={phone}
                onChange={e => { setPhone(e.target.value); setFieldError('') }}
              />
              <span className="cs-field-hint">{t('Pre-filled from your profile when available; shared only with HR for interview contact.')}</span>
            </label>
            <label className="cs-field">
              <span>{t('Short note to HR (optional)')}</span>
              <textarea rows={2} value={noteToHr} onChange={e => setNoteToHr(e.target.value)} />
            </label>
          </div>

          <label className={`apply-consent-box${consentAccepted ? ' is-checked' : ' is-unchecked'}`}>
            <input
              type="checkbox"
              checked={consentAccepted}
              aria-invalid={!consentAccepted}
              onChange={e => {
                setConsentAccepted(e.target.checked)
                setFieldError('')
              }}
            />
            <ShieldCheck size={18} aria-hidden="true" className="apply-consent-icon" />
            <span>
              {locale === 'vi'
                ? `Tôi đồng ý chia sẻ hồ sơ, thông tin liên hệ, CV và bài Khám phá công việc với ${companyName || t('this company')} cho đợt ứng tuyển này (có thể thu hồi bất kỳ lúc nào).`
                : `I consent to share my profile, contact info, CV, and Job Explore work with ${companyName || t('this company')} for this application (revocable anytime).`}
            </span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button type="button" onClick={onClose}>{t('Cancel')}</Button>
            <Button
              type="button"
              variant="primary"
              disabled={busy || (isCvOnly && !selectedCvId)}
              icon={<ArrowRight size={16} />}
              onClick={() => {
                if (!validateStepOne()) return
                if (isCvOnly) {
                  onStartExperience(buildPayload())
                } else {
                  setStep(2)
                }
              }}
            >
              {isCvOnly ? t('Submit application') : t('Submit profile & continue')}
            </Button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="wizard-info-box" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Sparkles size={20} aria-hidden="true" />
            <p style={{ margin: 0 }}>
              {locale === 'vi'
                ? `Hồ sơ của bạn đã được lưu! Sẵn sàng khám phá công việc thực tế của vị trí ${targetRole} tại ${companyName} chưa? Hãy hít thở sâu và bắt đầu nhé!`
                : `Your application details are saved! Ready to see what ${targetRole} at ${companyName} actually works on? Take a deep breath and let's begin!`}
            </p>
          </div>

          <div className="job-detail-pills">
            {formatExploreHours(metadata?.estimatedMinutes || 60, t, locale) && (
              <span className="job-detail-pill">
                <Clock3 size={14} aria-hidden="true" />
                <span>{formatExploreHours(metadata?.estimatedMinutes || 60, t, locale)}</span>
              </span>
            )}
            <span className="job-detail-pill">
              <span>
                {practicalCount} {t(practicalCount === 1 ? 'Explore task' : 'Explore tasks')}
                {hasQuiz ? ` + ${t('Quick Quiz')}` : ''}
              </span>
            </span>
            <span className="job-detail-pill">
              <span>{restricted ? t('Closed-book') : t('Open-book')}</span>
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
            <Button
              type="button"
              disabled={busy}
              onClick={() => onSaveForLater(buildPayload())}
            >
              {t('Save for later')}
            </Button>
            <Button
              type="button"
              variant="primary"
              busy={busy}
              onClick={() => onStartExperience(buildPayload())}
            >
              {t('Start Job Explore')}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
