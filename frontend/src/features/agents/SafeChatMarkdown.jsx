function renderInline(text, keyPrefix) {
  if (!text) return null
  const tokens = text.split(/(`[^`\n]+`|\*\*[^*\n]+?\*\*)/g)
  return tokens.map((token, idx) => {
    if (!token) return null
    const key = `${keyPrefix}-i${idx}`
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return <code key={key} className="student-chat-md-code">{token.slice(1, -1)}</code>
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      return <strong key={key}>{token.slice(2, -2)}</strong>
    }
    return token
  })
}

export default function SafeChatMarkdown({ text }) {
  if (typeof text !== 'string' || !text) return null

  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let idx = 0

  while (idx < lines.length) {
    const line = lines[idx]
    if (!line.trim()) {
      idx += 1
      continue
    }

    if (/^[-*]\s+/.test(line)) {
      const items = []
      while (idx < lines.length && /^[-*]\s+/.test(lines[idx])) {
        items.push(lines[idx].replace(/^[-*]\s+/, ''))
        idx += 1
      }
      blocks.push({ type: 'ul', items })
      continue
    }

    if (/^\d+\.\s+/.test(line)) {
      const items = []
      while (idx < lines.length && /^\d+\.\s+/.test(lines[idx])) {
        items.push(lines[idx].replace(/^\d+\.\s+/, ''))
        idx += 1
      }
      blocks.push({ type: 'ol', items })
      continue
    }

    if (/^#{1,3}\s+/.test(line)) {
      blocks.push({ type: 'heading', text: line.replace(/^#{1,3}\s+/, '') })
      idx += 1
      continue
    }

    const paraLines = []
    while (
      idx < lines.length &&
      lines[idx].trim() &&
      !/^[-*]\s+/.test(lines[idx]) &&
      !/^\d+\.\s+/.test(lines[idx]) &&
      !/^#{1,3}\s+/.test(lines[idx])
    ) {
      paraLines.push(lines[idx])
      idx += 1
    }
    blocks.push({ type: 'p', lines: paraLines })
  }

  return (
    <div className="student-chat-markdown">
      {blocks.map((block, bIdx) => {
        const key = `b-${bIdx}`
        if (block.type === 'ul') {
          return (
            <ul key={key} className="student-chat-md-list">
              {block.items.map((item, itemIdx) => (
                <li key={`${key}-${itemIdx}`}>{renderInline(item, `${key}-${itemIdx}`)}</li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={key} className="student-chat-md-list">
              {block.items.map((item, itemIdx) => (
                <li key={`${key}-${itemIdx}`}>{renderInline(item, `${key}-${itemIdx}`)}</li>
              ))}
            </ol>
          )
        }
        if (block.type === 'heading') {
          return (
            <p key={key} className="student-chat-md-heading">
              <strong>{renderInline(block.text, key)}</strong>
            </p>
          )
        }
        return (
          <p key={key}>
            {block.lines.map((paraLine, lIdx) => (
              <span key={`${key}-l${lIdx}`}>
                {lIdx > 0 && <br />}
                {renderInline(paraLine, `${key}-l${lIdx}`)}
              </span>
            ))}
          </p>
        )
      })}
    </div>
  )
}
