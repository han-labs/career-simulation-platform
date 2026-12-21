import { useId } from 'react'

/**
 * Cute friendly Jobi AI companion mascot SVG matching JobVibe's navy-blue palette.
 * Uses per-instance gradient IDs so multiple avatars on one screen never collide.
 */
export default function JobiMascot({
  size = 28,
  variant = 'badge',
  className = '',
  title,
  decorative = true,
}) {
  const uid = useId().replace(/:/g, '')
  const bgId = `jobi-bg-${uid}`
  const visorId = `jobi-visor-${uid}`
  const isLauncher = variant === 'launcher'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className ? `jobi-mascot ${className}` : 'jobi-mascot'}
      aria-hidden={decorative && !title ? 'true' : undefined}
      role={decorative && !title ? undefined : 'img'}
      aria-label={!decorative && title ? title : undefined}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={bgId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isLauncher ? '#ffffff' : '#eef6ff'} />
          <stop offset="100%" stopColor={isLauncher ? '#dbeafe' : '#cfe3fc'} />
        </linearGradient>
        <linearGradient id={visorId} x1="18" y1="22" x2="46" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0d2444" />
          <stop offset="100%" stopColor="#005b99" />
        </linearGradient>
      </defs>

      {/* Soft sky medallion backing ensures crisp contrast on dark headers and light bubbles */}
      <circle cx="32" cy="34" r="27" fill={`url(#${bgId})`} stroke="#93c5fd" strokeWidth="2.2" />

      {/* Friendly antenna spark */}
      <line x1="32" y1="13" x2="32" y2="7" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="5.5" r="3.6" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.2" />

      {/* Headset earpads */}
      <rect x="7" y="29" width="6.5" height="14" rx="3.2" fill="#0284c7" />
      <rect x="50.5" y="29" width="6.5" height="14" rx="3.2" fill="#0284c7" />

      {/* Rounded companion head */}
      <rect x="13" y="16" width="38" height="33" rx="15" fill="#ffffff" stroke="#0d2444" strokeWidth="2.6" />

      {/* Navy visor screen */}
      <rect x="17.5" y="21.5" width="29" height="21" rx="9.5" fill={`url(#${visorId})`} />

      {/* Warm friendly eyes */}
      <circle cx="25.5" cy="30" r="3.1" fill="#38bdf8" />
      <circle cx="26.5" cy="29" r="1.1" fill="#ffffff" />
      <circle cx="38.5" cy="30" r="3.1" fill="#38bdf8" />
      <circle cx="39.5" cy="29" r="1.1" fill="#ffffff" />

      {/* Gentle approachable smile */}
      <path
        d="M27 36.2C28.4 38.4 30.1 39.2 32 39.2C33.9 39.2 35.6 38.4 37 36.2"
        stroke="#7dd3fc"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Tiny collar accent */}
      <path
        d="M23 50.5C25.5 52.8 28.6 54 32 54C35.4 54 38.5 52.8 41 50.5"
        stroke="#0284c7"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
