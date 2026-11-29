import { Link } from 'react-router-dom'
import { ArrowUpRight, BookmarkMinus, BriefcaseBusiness } from 'lucide-react'
import { localized } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'

export default function ProfileExperienceList({ title, experiences, empty, onRemove, pending, company }) {
  const { t, locale } = useI18n()
  return <section className="profile-panel" id={company ? 'company-experiences' : undefined}>
    <h2>{title}</h2>
    {experiences.length === 0 ? <p className="profile-muted">{empty}</p> :
      <ul className={company ? 'profile-experiences company-listings' : 'profile-experiences'}>
        {experiences.map(item => <li key={item.id}>
          <Link to={'/simulations/' + encodeURIComponent(item.slug)} className="profile-experience-link">
            {company ? <span className="profile-symbol">
              {item.media?.companyLogoUrl ? <img src={item.media.companyLogoUrl} alt="" loading="lazy" /> : <BriefcaseBusiness aria-hidden="true" />}
            </span> : item.media?.cardImageUrl && <img src={item.media.cardImageUrl} alt="" loading="lazy" />}
            <span className="profile-experience-copy"><strong>{localized(item.metadata, locale, 'title')}</strong>
              {company && <small>{localized(item.metadata, locale, 'targetRole') || company}</small>}
              {company ? <span className="company-listing-tags">
                <span>{localized(item.metadata, locale, 'careerTrack')}</span>
                <span>{t(item.metadata.difficulty)}</span><span>{t(item.metadata.estimatedMinutes + ' minutes')}</span>
              </span> : <small>{localized(item.metadata, locale, 'careerTrack')} · {t(item.metadata.difficulty)} · {t(item.metadata.estimatedMinutes + ' minutes')}</small>}
            </span>
            <ArrowUpRight aria-hidden="true" />
          </Link>
          {onRemove && <button className="cs-button cs-button--secondary" type="button" disabled={Boolean(pending)} onClick={() => onRemove(item.id)}>
            <BookmarkMinus aria-hidden="true" /> {t('Remove saved experience')}
          </button>}
        </li>)}
      </ul>}
  </section>
}
