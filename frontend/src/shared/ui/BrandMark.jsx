export default function BrandMark({ compact = false }) {
  return <span className={'jobvibe-brand' + (compact ? ' jobvibe-brand--compact' : '')}>
    <img src="/images/jobvibe-wordmark.png" alt="JobVibe" width="640" height="147" />
  </span>
}
