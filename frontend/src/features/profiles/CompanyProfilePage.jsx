import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { Building2, Check, ExternalLink, Globe2, Info, MapPin, Pencil, Plus, Users } from 'lucide-react'
import { command } from '../../shared/api/coreApi.js'
import { apiRequest } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import AuthPromptDialog from '../../shared/ui/AuthPromptDialog.jsx'
import Button from '../../shared/ui/Button.jsx'
import CompanyAvatar from '../simulations/components/CompanyAvatar.jsx'
import JobListingCard from '../simulations/components/JobListingCard.jsx'
import { getCompanyAvatarTone, getCompanyInitials, normalizeJobCardItem } from '../simulations/utils/jobPresentation.js'
import ProfileImageFields from './ProfileImageFields.jsx'
import ProfileExperienceList from './ProfileExperienceList.jsx'
import ProfileHero from './ProfileHero.jsx'
import {
  followedCompanies,
  followedCompany,
  ownCompany,
  profileAsset,
  profileImageId,
  savedExperiences,
  sharedCompany,
  uploadProfileAsset,
} from './profileApi.js'
import useProfileRead from './useProfileRead.js'

function safeWebsiteUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const parsed = new URL(value.trim())
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed
  } catch {
    return null
  }
  return null
}

function CompanyMap({ address, autoLoad }) {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  if (!address) return null
  const query = encodeURIComponent(address)
  return (
    <section className="profile-panel company-location">
      <h2>{t('Company location')}</h2>
      <div className="profile-detail-row">
        <span className="profile-symbol"><MapPin aria-hidden="true" /></span>
        <p>{address}</p>
      </div>
      {autoLoad || show ? (
        <iframe
          className="company-map-frame"
          title={t('Company location map')}
          loading="lazy"
          referrerPolicy="no-referrer"
          src={'https://www.google.com/maps?q=' + query + '&output=embed'}
        />
      ) : (
        <Button className="company-map-preview" icon={<MapPin />} onClick={() => setShow(true)}>
          {t('Load Google Map')}
        </Button>
      )}
      <a
        className="company-map-link"
        href={'https://www.google.com/maps/search/?api=1&query=' + query}
        target="_blank"
        rel="noreferrer"
      >
        {t('Open in Google Maps')} <ExternalLink aria-hidden="true" />
      </a>
    </section>
  )
}

function CompanyAbout({ about }) {
  const { t } = useI18n()
  if (!about) {
    return <p className="profile-muted">{t('No company introduction yet.')}</p>
  }
  const paragraphs = String(about).split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
  if (paragraphs.length <= 1) {
    return <p className="profile-copy">{t(about)}</p>
  }
  return (
    <div className="company-about-paragraphs">
      {paragraphs.map((para, idx) => (
        <p key={idx} className="profile-copy">{t(para)}</p>
      ))}
    </div>
  )
}

function CompanyDetails({
  company,
  experiences,
  editingError,
  onRetry,
  publicView,
  enterpriseId,
  logoUrl,
  savedIds,
  saveBusyId,
  onToggleSave,
}) {
  const { t } = useI18n()
  const website = safeWebsiteUrl(company.website)
  const facts = [
    [Building2, 'Industry', company.industry],
    [Users, 'Company size', company.companySize],
    [MapPin, 'Headquarters', publicView ? company.location : null],
    [Globe2, 'Website', website],
  ]

  const publicJobs = useMemo(() => {
    if (!publicView || !Array.isArray(experiences)) return []
    const defaults = {
      enterpriseId: company.enterpriseId || enterpriseId,
      enterpriseName: company.name,
      companyLogoUrl: logoUrl || null,
    }
    return experiences.map(item => normalizeJobCardItem(item, defaults)).filter(Boolean)
  }, [publicView, experiences, company.enterpriseId, company.name, enterpriseId, logoUrl])

  return (
    <div className="profile-summary-grid company-summary-grid">
      <div className="profile-stack">
        <section className="profile-panel" id="company-overview">
          <h2>{t('About the company')}</h2>
          <CompanyAbout about={company.about} />
        </section>

        {editingError ? (
          <div className="profile-panel" role="alert">
            {t('Could not load published experiences.')} <Button onClick={onRetry}>{t('Try again')}</Button>
          </div>
        ) : publicView ? (
          <section className="profile-panel company-open-positions" id="company-experiences">
            <div className="company-positions-head">
              <h2>{t('Open positions')}</h2>
              <span className="company-positions-badge">{publicJobs.length}</span>
            </div>
            {publicJobs.length === 0 ? (
              <p className="profile-muted">{t('No open IT positions at the moment.')}</p>
            ) : (
              <div className="job-card-list">
                {publicJobs.map(job => {
                  const key = String(job.scenarioId ?? job.id ?? job.slug)
                  return (
                    <JobListingCard
                      key={job.slug || key}
                      job={job}
                      isSaved={Boolean(savedIds?.has?.(key))}
                      saveBusy={saveBusyId === key}
                      onToggleSave={onToggleSave}
                      headingAs="h3"
                    />
                  )
                })}
              </div>
            )}
          </section>
        ) : experiences ? (
          <ProfileExperienceList
            title={t('Open positions')}
            company={company.name}
            experiences={experiences}
            empty={t('No open IT positions at the moment.')}
          />
        ) : (
          <p role="status" className="profile-panel">{t('Loading published experiences…')}</p>
        )}
      </div>

      <aside className="profile-stack">
        <section className="profile-panel">
          <h2>{t('Company information')}</h2>
          <dl className="profile-facts">
            {facts.filter(([, , value]) => value).map(([Icon, label, value]) => (
              <div className="profile-detail-row" key={label}>
                <span className="profile-symbol"><Icon aria-hidden="true" /></span>
                <div>
                  <dt>{t(label)}</dt>
                  <dd>
                    {label === 'Website' ? (
                      <a target="_blank" rel="noreferrer" href={value.href}>{value.hostname}</a>
                    ) : (
                      t(value)
                    )}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
          {!facts.some(([, , value]) => value) && <p className="profile-muted">{t('No company details yet.')}</p>}
        </section>
        <CompanyMap key={company.location} address={company.location} autoLoad={publicView || company.published} />
      </aside>
    </div>
  )
}

function CompanyEditor({ company, onSaved, onCancel }) {
  const { t } = useI18n()
  const [images, setImages] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const logoId = await profileImageId(images.logo, company.logoId, uploadProfileAsset)
      const coverId = await profileImageId(images.cover, company.coverId, uploadProfileAsset)
      onSaved(await command(ownCompany, {
        about: data.get('about'),
        industry: data.get('industry'),
        location: data.get('location'),
        website: data.get('website'),
        companySize: data.get('companySize'),
        logoId,
        coverId,
      }, company.revision, 'PUT'))
    } catch (err) {
      setError(err.status === 409 ? 'A newer profile was saved. Copy your changes before closing this editor.' : err.message)
    } finally { setBusy(false) }
  }
  return (
    <section className="profile-panel">
      <h2>{t('Edit company profile')}</h2>
      {error && <p role="alert" className="profile-error">{t(error)}</p>}
      <form onSubmit={save} className="profile-form">
        <fieldset disabled={busy}>
          <label className="cs-field">{t('About the company')}<textarea name="about" rows={5} maxLength={3000} defaultValue={company.about} /></label>
          <div className="profile-form-grid">
            <label className="cs-field">{t('Industry')}<input name="industry" maxLength={120} defaultValue={company.industry} /></label>
            <label className="cs-field">{t('Company size')}<input name="companySize" maxLength={120} defaultValue={company.companySize} /></label>
            <label className="cs-field">{t('Location')}<input name="location" maxLength={180} defaultValue={company.location} /></label>
            <label className="cs-field">{t('Website')}<input type="url" name="website" maxLength={500} defaultValue={company.website} /></label>
          </div>
          <ProfileImageFields images={images} setImages={setImages} fields={[
            { key: 'logo', label: 'Company logo', saved: company.logoId },
            { key: 'cover', label: 'Cover photo', saved: company.coverId },
          ]} />
          <div className="profile-actions">
            <Button variant="primary" type="submit" busy={busy}>{t('Save profile')}</Button>
            <Button onClick={onCancel}>{t('Cancel')}</Button>
          </div>
        </fieldset>
      </form>
    </section>
  )
}

function MonogramFallback({ name }) {
  const tone = getCompanyAvatarTone(name)
  const initials = getCompanyInitials(name)
  return (
    <span className={`company-hero-monogram jv-tone-${tone}`} aria-hidden="true">
      {initials}
    </span>
  )
}

export default function CompanyProfilePage() {
  const { t } = useI18n()
  const company = useProfileRead(ownCompany)
  const catalogue = useProfileRead(company.data ? ownCompany + '/experiences' : null)
  const [editing, setEditing] = useState(false)
  const p = company.data
  const ownerFollowers = p?.followerCount ?? 0
  return (
    <div className="cs-ui feature-page section-shell profile-page company-profile-page">
      {company.error ? (
        <div role="alert">
          {t('Company profile unavailable.')} {company.error.status === 401
            ? <Link to="/account">{t('Sign in')}</Link>
            : <Button onClick={company.reload}>{t('Try again')}</Button>}
        </div>
      ) : !p ? (
        <p role="status">{t('Loading profile…')}</p>
      ) : (
        <>
          <ProfileHero
            company
            name={p.name}
            headline={p.industry && t(p.industry)}
            avatar={p.logoId ? profileAsset(ownCompany + '/media/logo', p.revision) : catalogue.data?.find(row => row.media?.companyLogoUrl)?.media.companyLogoUrl}
            avatarFallback={<MonogramFallback name={p.name} />}
            cover={p.coverId && profileAsset(ownCompany + '/media/cover', p.revision)}
            metadata={
              <div className="company-hero-stats">
                {catalogue.data && (
                  <p className="company-experience-count">
                    {t('Open positions')} <strong>{catalogue.data.length}</strong>
                  </p>
                )}
                {p.followerCount != null && (
                  <p className="company-follower-count">
                    <strong>{ownerFollowers}</strong> {t(ownerFollowers === 1 ? 'follower' : 'followers')}
                  </p>
                )}
              </div>
            }
            actions={
              <>
                {p.published && (
                  <Link to={'/companies/' + p.enterpriseId} className="cs-button cs-button--secondary">
                    <ExternalLink aria-hidden="true" /> {t('View company page')}
                  </Link>
                )}
                <Button variant="primary" icon={<Pencil />} onClick={() => setEditing(true)}>
                  {t('Edit company profile')}
                </Button>
              </>
            }
          />
          {!p.published && (
            <div className="company-verification-banner" role="status">
              <Info size={16} aria-hidden="true" />
              <span>{t('Only verified companies have a page that candidates can open.')}</span>
            </div>
          )}
          {editing ? (
            <CompanyEditor company={p} onCancel={() => setEditing(false)} onSaved={value => { company.update(value); setEditing(false) }} />
          ) : (
            <CompanyDetails company={p} experiences={catalogue.data} editingError={catalogue.error} onRetry={catalogue.reload} />
          )}
        </>
      )}
    </div>
  )
}

export function PublicCompanyProfilePage() {
  const { t } = useI18n()
  const { id } = useParams()
  const outlet = useOutletContext()
  const role = outlet?.role
  const path = sharedCompany(id)
  const company = useProfileRead(path)
  const p = company.data

  const [studentFollows, setStudentFollows] = useState([])
  const [followBusy, setFollowBusy] = useState(false)
  const [followError, setFollowError] = useState('')
  const [followerAdjust, setFollowerAdjust] = useState({ id: '', delta: 0 })
  const [saveBusyId, setSaveBusyId] = useState('')
  const [authDialog, setAuthDialog] = useState(null)

  const savedList = useProfileRead(role === 'STUDENT' ? savedExperiences : null)
  const savedIds = useMemo(
    () => new Set((savedList.data || []).map(item => String(item.id))),
    [savedList.data],
  )

  useEffect(() => {
    if (role !== 'STUDENT') return undefined
    let active = true
    apiRequest(followedCompanies)
      .then(rows => {
        if (active && Array.isArray(rows)) {
          setStudentFollows(rows)
          setFollowerAdjust({ id: String(id || ''), delta: 0 })
        }
      })
      .catch(() => {
        if (active) setStudentFollows([])
      })
    return () => { active = false }
  }, [role, id])

  const targetEnterpriseId = String(p?.enterpriseId || id || '')
  const followerDelta = followerAdjust.id === targetEnterpriseId ? followerAdjust.delta : 0
  const isFollowing = role === 'STUDENT' && studentFollows.some(item => String(item.enterpriseId) === targetEnterpriseId)
  const displayFollowers = Math.max(0, (p?.followerCount ?? 0) + followerDelta)
  const companyLogoUrl = p
    ? (p.logo ? profileAsset(path + '/media/logo') : p.experiences?.find(row => row.media?.companyLogoUrl)?.media.companyLogoUrl || null)
    : null

  async function handleToggleFollow() {
    if (role !== 'STUDENT') {
      setAuthDialog({
        title: t('Sign in to follow companies'),
        description: t('Sign in or create a free candidate account to follow companies and keep track of their IT openings.'),
      })
      return
    }
    const nextFollowing = !isFollowing
    setFollowBusy(true)
    setFollowError('')
    try {
      await apiRequest(followedCompany(targetEnterpriseId), { method: nextFollowing ? 'PUT' : 'DELETE' })
      setStudentFollows(current =>
        nextFollowing
          ? [...current.filter(item => String(item.enterpriseId) !== targetEnterpriseId), { enterpriseId: targetEnterpriseId }]
          : current.filter(item => String(item.enterpriseId) !== targetEnterpriseId),
      )
      setFollowerAdjust(prev => ({
        id: targetEnterpriseId,
        delta: (prev.id === targetEnterpriseId ? prev.delta : 0) + (nextFollowing ? 1 : -1),
      }))
    } catch (err) {
      if (err?.status === 401) {
        setAuthDialog({
          title: t('Sign in to follow companies'),
          description: t('Sign in or create a free candidate account to follow companies and keep track of their IT openings.'),
        })
      } else {
        setFollowError(err?.message || t('Could not update follow status.'))
      }
    } finally {
      setFollowBusy(false)
    }
  }

  async function handleToggleSave(card) {
    if (role !== 'STUDENT') {
      setAuthDialog({
        title: t('Sign in to save jobs'),
        description: t('Sign in or create a free candidate account to save your favorite IT positions and revisit them anytime.'),
      })
      return
    }
    const targetId = String(card.scenarioId ?? card.id)
    const currentlySaved = savedIds.has(targetId)
    setSaveBusyId(targetId)
    try {
      await apiRequest(`${savedExperiences}/${encodeURIComponent(targetId)}`, {
        method: currentlySaved ? 'DELETE' : 'PUT',
      })
      const current = Array.isArray(savedList.data) ? savedList.data : []
      savedList.update(
        currentlySaved
          ? current.filter(item => String(item.id) !== targetId)
          : [...current, { id: targetId, slug: card.slug, metadata: card, media: card.media }],
      )
    } catch (err) {
      if (err?.status === 401) {
        setAuthDialog({
          title: t('Sign in to save jobs'),
          description: t('Sign in or create a free candidate account to save your favorite IT positions and revisit them anytime.'),
        })
      } else {
        setFollowError(err?.message || t('Could not update saved job.'))
      }
    } finally {
      setSaveBusyId('')
    }
  }

  const canInteractAsStudent = !role || role === 'STUDENT'

  return (
    <div className="cs-ui feature-page section-shell profile-page company-profile-page">
      {company.error ? (
        <h1>{t('Company profile unavailable.')}</h1>
      ) : !p ? (
        <p role="status">{t('Loading profile…')}</p>
      ) : (
        <>
          <ProfileHero
            company
            name={p.name}
            headline={p.industry && t(p.industry)}
            avatar={companyLogoUrl}
            avatarFallback={<MonogramFallback name={p.name} />}
            cover={p.cover && profileAsset(path + '/media/cover')}
            metadata={
              <div className="company-hero-stats">
                <p className="company-experience-count">
                  {t('Open positions')} <strong>{p.experiences?.length ?? 0}</strong>
                </p>
                <p className="company-follower-count">
                  <strong>{displayFollowers}</strong> {t(displayFollowers === 1 ? 'follower' : 'followers')}
                </p>
              </div>
            }
            actions={
              canInteractAsStudent && (
                <Button
                  type="button"
                  variant={isFollowing ? 'secondary' : 'primary'}
                  className={`company-follow-btn${isFollowing ? ' is-following' : ''}`}
                  busy={followBusy}
                  aria-pressed={isFollowing}
                  icon={isFollowing ? <Check size={16} /> : <Plus size={16} />}
                  onClick={handleToggleFollow}
                >
                  {t(isFollowing ? 'Following' : 'Follow')}
                </Button>
              )
            }
          />
          {followError && <p role="alert" className="profile-error">{followError}</p>}
          <CompanyDetails
            company={p}
            experiences={p.experiences || []}
            publicView
            enterpriseId={targetEnterpriseId}
            logoUrl={companyLogoUrl}
            savedIds={savedIds}
            saveBusyId={saveBusyId}
            onToggleSave={canInteractAsStudent ? handleToggleSave : undefined}
          />
        </>
      )}

      <AuthPromptDialog
        open={Boolean(authDialog)}
        title={authDialog?.title}
        description={authDialog?.description}
        onClose={() => setAuthDialog(null)}
      />
    </div>
  )
}
