import React from 'react'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import BrandMark from './BrandMark.jsx'

describe('JobVibe brand component', () => {
  it('renders the supplied wordmark with accessible text and its aspect ratio', () => {
    const html = renderToStaticMarkup(React.createElement(BrandMark))
    expect(html).toContain('src="/images/jobvibe-wordmark.png"')
    expect(html).toContain('alt="JobVibe"')
    expect(html).toContain('width="640" height="147"')
    expect(html).not.toContain('logo.jpg')
  })

  it('applies compact styling when requested', () => {
    const defaultHtml = renderToStaticMarkup(React.createElement(BrandMark))
    const compactHtml = renderToStaticMarkup(React.createElement(BrandMark, { compact: true }))
    expect(defaultHtml).not.toContain('jobvibe-brand--compact')
    expect(compactHtml).toContain('jobvibe-brand--compact')
  })
})
