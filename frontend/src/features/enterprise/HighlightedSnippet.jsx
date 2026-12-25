import { useMemo } from 'react'

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Safely renders matched terms wrapped in `<mark className="ats-highlight">`
 * without `dangerouslySetInnerHTML`.
 */
export default function HighlightedSnippet({ text, matchedTerms = [] }) {
  const segments = useMemo(() => {
    const source = String(text || '')
    const terms = Array.isArray(matchedTerms)
      ? [...new Set(matchedTerms.map(t => String(t || '').trim()).filter(Boolean))].sort(
          (a, b) => b.length - a.length,
        )
      : []
    if (!source || !terms.length) return [{ matched: false, value: source }]

    const regex = new RegExp(
      `(?<![A-Za-z0-9\\p{L}])(${terms.map(escapeRegExp).join('|')})(?![A-Za-z0-9\\p{L}])`,
      'giu',
    )
    const out = []
    let last = 0
    let match = regex.exec(source)
    while (match) {
      if (match.index > last) {
        out.push({ matched: false, value: source.slice(last, match.index) })
      }
      out.push({ matched: true, value: match[0] })
      last = match.index + match[0].length
      match = regex.exec(source)
    }
    if (last < source.length) {
      out.push({ matched: false, value: source.slice(last) })
    }
    return out.length ? out : [{ matched: false, value: source }]
  }, [text, matchedTerms])

  return (
    <p className="ats-snippet-text">
      {segments.map((seg, idx) =>
        seg.matched ? (
          <mark key={idx} className="ats-highlight">
            {seg.value}
          </mark>
        ) : (
          <span key={idx}>{seg.value}</span>
        ),
      )}
    </p>
  )
}
