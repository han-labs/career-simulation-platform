import { Fragment } from 'react'
import TaskRichText from './TaskRichText.jsx'
import { parseJdSections } from '../utils/jdParser.js'
import './formattedJobDescription.css'

function renderBoldInline(text) {
  const rawText = String(text || '')
  const parts = rawText.split(/(\*\*[^*]+\*\*)/g)
  if (parts.length === 1) {
    if (rawText.endsWith(':') && rawText.length <= 70 && !/[.;!?]/.test(rawText.slice(0, -1))) {
      return <strong className="jd-inline-strong">{rawText}</strong>
    }
    const kvMatch = rawText.match(/^([A-Za-zÀ-ỹ0-9\s/&+()-]{2,36}):\s+(.+)$/)
    if (kvMatch && !/^https?$/i.test(kvMatch[1])) {
      return (
        <>
          <strong className="jd-inline-strong">{kvMatch[1]}:</strong> {kvMatch[2]}
        </>
      )
    }
    return rawText
  }
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={idx} className="jd-inline-strong">{part.slice(2, -2)}</strong>
      : <Fragment key={idx}>{part}</Fragment>,
  )
}

export default function FormattedJobDescription({ value }) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return null
  if (/<\/?(?:p|div|br|ul|ol|li|h[1-6]|pre|code|strong|em|b|i|a|blockquote)\b/i.test(raw)) {
    return <TaskRichText value={raw} className="job-jd-richtext" allowLinks />
  }

  const sections = parseJdSections(raw)

  return (
    <div className="job-jd-formatted">
      {sections.map((section, sIdx) => (
        <section key={sIdx} className="job-jd-section">
          {section.heading && <h3 className="job-jd-heading">{section.heading}</h3>}
          <div className="job-jd-blocks">
            {section.blocks.map((block, bIdx) => {
              if (block.type === 'ul') {
                return (
                  <ul key={bIdx} className="job-jd-bullet-list">
                    {block.items.map((item, i) => (
                      <li key={i}>
                        <span className="job-jd-dot" aria-hidden="true" />
                        <span>{renderBoldInline(item)}</span>
                      </li>
                    ))}
                  </ul>
                )
              }
              if (block.type === 'ol') {
                return (
                  <ol key={bIdx} className="job-jd-ordered-list">
                    {block.items.map((item, i) => (
                      <li
                        key={i}
                        value={item.num}
                        className={item.text.endsWith(':') ? 'job-jd-subhead' : undefined}
                      >
                        {renderBoldInline(item.text)}
                      </li>
                    ))}
                  </ol>
                )
              }
              return (
                <p key={bIdx} className="job-jd-paragraph">
                  {block.lines.map((lineText, lIdx) => (
                    <Fragment key={lIdx}>
                      {lIdx > 0 && <br />}
                      {renderBoldInline(lineText)}
                    </Fragment>
                  ))}
                </p>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
