import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, ExternalLink, Globe2, MapPin, Pencil, Users } from 'lucide-react'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import ProfileImageFields from './ProfileImageFields.jsx'
import ProfileExperienceList from './ProfileExperienceList.jsx'
import ProfileHero from './ProfileHero.jsx'
import { ownCompany, profileAsset, profileImageId, sharedCompany, uploadProfileAsset } from './profileApi.js'
import useProfileRead from './useProfileRead.js'

function CompanyMap({ address, autoLoad }) {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  if (!address) return null
  const query = encodeURIComponent(address)
  return <section className="profile-panel company-location">
    <h2>{t('Company location')}</h2>
    <div className="profile-detail-row"><span className="profile-symbol"><MapPin aria-hidden="true" /></span><p>{address}</p></div>
    {autoLoad || show ? <iframe className="company-map-frame" title={t('Company location map')} loading="lazy"
      referrerPolicy="no-referrer" src={'https://www.google.com/maps?q=' + query + '&output=embed'} />
      : <Button className="company-map-preview" icon={<MapPin />} onClick={() => setShow(true)}>{t('Load Google Map')}</Button>}
    <a className="company-map-link" href={'https://www.google.com/maps/search/?api=1&query=' + query}
      target="_blank" rel="noreferrer">{t('Open in Google Maps')} <ExternalLink aria-hidden="true" /></a>
  </section>
}

function CompanyDetails({ company, experiences, editingError, onRetry, publicView }) {
  const { t } = useI18n()
  const facts = [[Building2, 'Industry', company.industry], [Users, 'Company size', company.companySize], [Globe2, 'Website', company.website]]
  return <div className="profile-summary-grid company-summary-grid">
    <div className="profile-stack">
      <section className="profile-panel" id="company-overview"><h2>{t('About the company')}</h2>
        <p className="profile-copy">{company.about ? t(company.about) : t('No company introduction yet.')}</p>
      </section>
      {editingError ? <div className="profile-panel" role="alert">{t('Could not load published experiences.')} <Button onClick={onRetry}>{t('Try again')}</Button></div> :
        experiences ? <ProfileExperienceList title={t('Published experiences')} company={company.name}
          experiences={experiences} empty={t('No experiences published yet.')} /> :
          <p role="status" className="profile-panel">{t('Loading published experiences…')}</p>}
    </div>
    <aside className="profile-stack">
      <section className="profile-panel"><h2>{t('Company information')}</h2>
        <dl className="profile-facts">
          {facts.filter(([, , value]) => value).map(([Icon, label, value]) => <div className="profile-detail-row" key={label}>
            <span className="profile-symbol"><Icon aria-hidden="true" /></span>
            <div><dt>{t(label)}</dt><dd>{label === 'Website' ? <a target="_blank" rel="noreferrer" href={value}>{new URL(value).hostname}</a> : t(value)}</dd></div>
          </div>)}
        </dl>
        {!facts.some(([, , value]) => value) && <p className="profile-muted">{t('No company details yet.')}</p>}
      </section>
      <CompanyMap key={company.location} address={company.location} autoLoad={publicView || company.published} />
    </aside>
  </div>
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
      onSaved(await command(ownCompany, { about: data.get('about'), industry: data.get('industry'),
        location: data.get('location'), website: data.get('website'), companySize: data.get('companySize'), logoId, coverId }, company.revision, 'PUT'))
    } catch (err) {
      setError(err.status === 409 ? 'A newer profile was saved. Copy your changes before closing this editor.' : err.message)
    } finally { setBusy(false) }
  }
  return <section className="profile-panel"><h2>{t('Edit company profile')}</h2>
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
}

export default function CompanyProfilePage() {
  const { t } = useI18n()
  const company = useProfileRead(ownCompany)
  const catalogue = useProfileRead(company.data ? ownCompany + '/experiences' : null)
  const [editing, setEditing] = useState(false)
  const p = company.data
  return <div className="cs-ui feature-page section-shell profile-page company-profile-page">
    <Link className="back-link" to="/enterprise"><ArrowLeft aria-hidden="true" /> {t('Enterprise workspace')}</Link>
    {company.error ? <div role="alert">{t('Company profile unavailable.')} {company.error.status === 401
      ? <Link to="/account">{t('Sign in')}</Link> : <Button onClick={company.reload}>{t('Try again')}</Button>}</div>
      : !p ? <p role="status">{t('Loading profile…')}</p>
      : <><ProfileHero company name={p.name} headline={p.industry && t(p.industry)}
          avatar={p.logoId ? profileAsset(ownCompany + '/media/logo', p.revision) : catalogue.data?.find(row => row.media?.companyLogoUrl)?.media.companyLogoUrl}
          cover={p.coverId && profileAsset(ownCompany + '/media/cover', p.revision)}
          metadata={catalogue.data && <p className="company-experience-count">{t('Published experiences')} <strong>{catalogue.data.length}</strong></p>}
          actions={<>
            {p.published && <Link to={'/companies/' + p.enterpriseId} className="cs-button cs-button--secondary"><ExternalLink aria-hidden="true" /> {t('View company page')}</Link>}
            <Button variant="primary" icon={<Pencil />} onClick={() => setEditing(true)}>{t('Edit company profile')}</Button>
          </>} />
        {!p.published && <p className="profile-status company-verification">{t('Only verified companies have a page that candidates can open.')}</p>}
        {editing ? <CompanyEditor company={p} onCancel={() => setEditing(false)} onSaved={value => { company.update(value); setEditing(false) }} />
          : <CompanyDetails company={p} experiences={catalogue.data} editingError={catalogue.error} onRetry={catalogue.reload} />}</>}
  </div>
}

export function PublicCompanyProfilePage() {
  const { t } = useI18n()
  const { id } = useParams()
  const path = sharedCompany(id)
  const company = useProfileRead(path)
  const p = company.data
  return <div className="cs-ui feature-page section-shell profile-page company-profile-page">
    <Link className="back-link" to="/simulations"><ArrowLeft aria-hidden="true" /> {t('Back to catalog')}</Link>
    {company.error ? <h1>{t('Company profile unavailable.')}</h1> : !p ? <p role="status">{t('Loading profile…')}</p> :
      <><ProfileHero company name={p.name} headline={p.industry && t(p.industry)}
        avatar={p.logo ? profileAsset(path + '/media/logo') : p.experiences.find(row => row.media?.companyLogoUrl)?.media.companyLogoUrl}
        cover={p.cover && profileAsset(path + '/media/cover')}
        metadata={<p className="company-experience-count">{t('Published experiences')} <strong>{p.experiences.length}</strong></p>} />
        <CompanyDetails company={p} experiences={p.experiences} publicView />
      </>}
  </div>
}
