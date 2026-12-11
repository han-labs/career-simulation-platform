import { Building2, UserRound } from 'lucide-react'
import './profiles.css'

export default function ProfileHero({ label, name, headline, avatar, avatarFallback, cover, company, actions, avatarAction, coverAction, metadata, secondaryActions }) {
  const Icon = company ? Building2 : UserRound
  return <header className={'profile-hero' + (company ? ' profile-hero--company' : '')}>
    {(!company || cover) && <div className="profile-cover">{cover && <img src={cover} alt="" />}{coverAction}</div>}
    <div className="profile-hero-body">
      <div className={'profile-avatar' + (company ? ' profile-company-logo' : '')}>
        {avatar ? <img src={avatar} alt="" /> : (avatarFallback || <Icon aria-hidden="true" />)}{avatarAction}
      </div>
      <div className="profile-hero-row">
        <div>
          {label && <p className="profile-kicker">{label}</p>}
          <h1>{name}</h1>
          {headline && <p className="profile-headline">{headline}</p>}
          {metadata}
          {secondaryActions}
        </div>
        {actions && <div className="profile-actions">{actions}</div>}
      </div>
    </div>
  </header>
}
