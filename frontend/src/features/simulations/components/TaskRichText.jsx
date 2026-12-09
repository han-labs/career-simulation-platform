import { createElement } from 'react'

const allowed = new Set(['p', 'div', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'br', 'pre', 'code', 'blockquote', 'h3', 'h4'])
const discard = new Set(['script', 'style', 'iframe', 'object', 'embed', 'img', 'svg', 'math', 'form', 'input', 'button', 'template'])

const PLAIN_HEADINGS = new Set([
  'objective',
  'context & sample data',
  'sample data',
  'inputs & sample data',
  'step-by-step guide',
  'deliverable checklist',
  'expected output',
  'mục tiêu',
  'dữ liệu mẫu',
  'ngữ cảnh & dữ liệu mẫu',
  'các bước thực hiện',
  'hướng dẫn từng bước',
  'yêu cầu sản phẩm',
])

function isPlainSectionHeading(trimmed) {
  if (!trimmed || trimmed.length > 64) return false
  if (!trimmed.endsWith(':')) return false
  const clean = trimmed.slice(0, -1).trim().toLowerCase()
  return PLAIN_HEADINGS.has(clean)
}

function renderPlainTaskBlocks(text, className) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let bulletBuffer = null
  let jsonBraceDepth = 0
  let codeBuffer = null
  let inFence = false

  const flushBullets = () => {
    if (bulletBuffer?.length) {
      blocks.push({ type: 'ul', items: bulletBuffer })
    }
    bulletBuffer = null
  }

  const flushCode = () => {
    if (codeBuffer?.length) {
      blocks.push({ type: 'pre', text: codeBuffer.join('\n') })
    }
    codeBuffer = null
    jsonBraceDepth = 0
  }

  for (const line of lines) {
    const trimmed = line.trim()

    if (trimmed.startsWith('```')) {
      flushBullets()
      if (!inFence) {
        flushCode()
        inFence = true
        codeBuffer = []
      } else {
        inFence = false
        flushCode()
      }
      continue
    }

    if (inFence) {
      codeBuffer.push(line)
      continue
    }

    if (codeBuffer) {
      codeBuffer.push(line)
      for (const ch of line) {
        if (ch === '{') jsonBraceDepth += 1
        else if (ch === '}') jsonBraceDepth -= 1
      }
      if (jsonBraceDepth <= 0) {
        flushCode()
      }
      continue
    }

    if (!trimmed) {
      flushBullets()
      continue
    }

    if (trimmed.startsWith('{') && (trimmed.endsWith('}') || trimmed.includes('"'))) {
      flushBullets()
      if (trimmed.endsWith('}')) {
        try {
          const formatted = JSON.stringify(JSON.parse(trimmed), null, 2)
          blocks.push({ type: 'pre', text: formatted })
        } catch {
          blocks.push({ type: 'pre', text: trimmed })
        }
      } else {
        codeBuffer = [line]
        jsonBraceDepth = 0
        for (const ch of line) {
          if (ch === '{') jsonBraceDepth += 1
          else if (ch === '}') jsonBraceDepth -= 1
        }
        if (jsonBraceDepth <= 0) flushCode()
      }
      continue
    }

    if (isPlainSectionHeading(trimmed)) {
      flushBullets()
      blocks.push({ type: 'h4', text: trimmed.slice(0, -1).trim() })
      continue
    }

    const bulletMatch = trimmed.match(/^(?:[-•*+])\s+(.+)$/)
    if (bulletMatch) {
      if (!bulletBuffer) bulletBuffer = []
      bulletBuffer.push(bulletMatch[1].trim())
      continue
    }

    flushBullets()
    const stepMatch = trimmed.match(/^((?:Step|Bước)\s+\d{1,2})\s*:\s+(.+)$/i)
    if (stepMatch) {
      blocks.push({ type: 'step', label: stepMatch[1], body: stepMatch[2] })
      continue
    }

    blocks.push({ type: 'p', text: trimmed })
  }

  flushBullets()
  flushCode()

  return (
    <div className={`task-rich-text ${className}`}>
      {blocks.map((b, idx) => {
        if (b.type === 'h4') return <h4 key={idx}>{b.text}</h4>
        if (b.type === 'pre') return <pre key={idx}><code>{b.text}</code></pre>
        if (b.type === 'ul') return <ul key={idx}>{b.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
        if (b.type === 'step') {
          return (
            <p key={idx} className="task-step-line">
              <strong>{b.label}:</strong> {b.body}
            </p>
          )
        }
        return <p key={idx}>{b.text}</p>
      })}
    </div>
  )
}

// Parse in an inert template; render only newly constructed React nodes and safe links.
// Never mount source DOM/attributes or recursively decode encoded code examples.
export default function TaskRichText({ value, className = '', allowLinks = true }) {
  const text = typeof value === 'string' ? value : ''
  if (!/<\/?(?:p|div|br|ul|ol|li|h[1-6]|pre|code|strong|em|b|i|a|blockquote|script|style|iframe|img|svg)\b/i.test(text)) {
    const hasStructuredPlain =
      /^(?:Objective|Context & Sample Data|Step-by-step Guide|Deliverable Checklist|Mục tiêu|Dữ liệu mẫu|Các bước thực hiện)\s*:/im.test(text) ||
      /^(?:Step|Bước)\s+\d+\s*:/im.test(text) ||
      text.includes('```')
    if (hasStructuredPlain) {
      return renderPlainTaskBlocks(text, className)
    }
    return <div className={`task-rich-text task-rich-text--plain ${className}`}>{text}</div>
  }
  const template = document.createElement('template')
  template.innerHTML = text
  function nodes(parent) {
    return [...parent.childNodes].map((node, key) => {
      if (node.nodeType === 3) return node.textContent
      if (node.nodeType !== 1) return null
      const tag = node.tagName.toLowerCase()
      if (discard.has(tag)) return null
      const children = nodes(node)
      if (tag === 'a') {
        const href = node.getAttribute('href')?.trim() ?? ''
        if (allowLinks && /^https?:\/\//i.test(href)) {
          try {
            const url = new URL(href)
            if (['https:', 'http:'].includes(url.protocol)) return <a key={key} href={url.href} rel="noreferrer" target="_blank">{children}</a>
          } catch { /* Keep link text when the source URL is malformed. */ }
        }
        return <span key={key}>{children}</span>
      }
      const element = /^h[1-6]$/.test(tag) ? 'h3' : tag
      if (!allowed.has(element)) return <span key={key}>{children}</span>
      return createElement(element, { key }, element === 'br' ? undefined : children)
    })
  }
  return <div className={`task-rich-text ${className}`}>{nodes(template.content)}</div>
}
