import { useState } from 'react'
import { getCompanyAvatarTone, getCompanyInitials } from '../utils/jobPresentation.js'
import './CompanyAvatar.css'

export default function CompanyAvatar({ name, logoUrl, size = 'md', className = '' }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const cleanLogoUrl = typeof logoUrl === 'string' && !['null', 'undefined'].includes(logoUrl.trim().toLowerCase())
    ? logoUrl.trim()
    : ''
  const showImage = Boolean(cleanLogoUrl) && failedSrc !== cleanLogoUrl
  const tone = getCompanyAvatarTone(name)
  const initials = getCompanyInitials(name)

  return (
    <span
      className={`jv-company-avatar jv-company-avatar--${size}${showImage ? '' : ` jv-company-avatar--monogram jv-tone-${tone}`}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={cleanLogoUrl}
          alt=""
          loading="lazy"
          onError={() => setFailedSrc(cleanLogoUrl)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </span>
  )
}
