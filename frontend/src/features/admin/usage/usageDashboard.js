export const MAX_USAGE_WINDOW_DAYS = 3660

export const initialFilters = {
  range: '7d',
  customFrom: '',
  customTo: '',
  agent: '',
  provider: '',
  model: '',
  outcome: '',
  sort: 'newest',
}

export function defaultCustomBounds(now = new Date()) {
  const end = now.toISOString().slice(0, 10)
  const start = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10)
  return { customFrom: start, customTo: end }
}

export function validateCustomRange(customFrom, customTo) {
  if (!customFrom || !customTo || !/^\d{4}-\d{2}-\d{2}$/.test(customFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(customTo)) {
    return 'Select both start and end dates.'
  }
  const fromMs = Date.parse(`${customFrom}T00:00:00.000Z`)
  const toMs = Date.parse(`${customTo}T23:59:59.999Z`)
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    return 'End date must be on or after start date.'
  }
  if ((toMs - fromMs) / 86400000 > MAX_USAGE_WINDOW_DAYS) {
    return 'Custom date range cannot exceed 3660 days.'
  }
  return ''
}

export function usageRequest(filters, now = new Date()) {
  if (filters.range === 'custom' && !validateCustomRange(filters.customFrom, filters.customTo)) {
    return {
      ...filters,
      from: `${filters.customFrom}T00:00:00.000Z`,
      to: `${filters.customTo}T23:59:59.999Z`,
    }
  }
  const days = ({
    '24h': 1,
    '7d': 7,
    '30d': 30,
    '1y': 365,
    '366d': 366,
    'all': 3650,
  })[filters.range] ?? 7
  return {
    ...filters,
    from: new Date(now.getTime() - days * 86400000).toISOString(),
    to: now.toISOString(),
  }
}

export function regionsUrl(request) {
  if (request.range === 'custom' && request.from && request.to) {
    const query = new URLSearchParams({
      range: 'custom',
      from: request.from,
      to: request.to,
    })
    return `/v2/admin/ai-regions?${query}`
  }
  return `/v2/admin/ai-regions?range=${encodeURIComponent(request.range || '7d')}`
}

export function usageUrl(request, cursor) {
  const query = new URLSearchParams({ view: 'dashboard', from: request.from, to: request.to, limit: '20' })
  if (request.sort) query.set('sort', request.sort)
  for (const key of ['agent', 'provider', 'model', 'outcome']) if (request[key]) query.set(key, request[key])
  if (cursor) query.set('cursor', cursor)
  return '/v2/admin/agent-usage?' + query
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/

export function sanitizeCsvCell(value) {
  if (value == null) return ''
  let text = String(value)
  if (CSV_FORMULA_PREFIX.test(text)) {
    text = `'${text}`
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

export function csvRow(cells) {
  return cells.map(sanitizeCsvCell).join(',')
}

export function buildUsageCsv({
  request = {},
  data = null,
  regions = [],
  enterpriseUsage = [],
  platformSummary = null,
  exportedAt = new Date(),
}) {
  const dateStamp = exportedAt.toISOString().slice(0, 10)
  const lines = [
    csvRow(['Section', 'Field', 'Value']),
    csvRow(['Meta', 'Report', 'JobVibe AI Usage Report']),
    csvRow(['Meta', 'Range', request.range ?? '7d']),
    csvRow(['Meta', 'FromUTC', data?.from ?? request.from ?? '']),
    csvRow(['Meta', 'ToUTC', data?.to ?? request.to ?? '']),
    csvRow(['Meta', 'Sort', request.sort ?? 'newest']),
    csvRow(['Meta', 'AgentFilter', request.agent || 'ALL']),
    csvRow(['Meta', 'ProviderFilter', request.provider || 'ALL']),
    csvRow(['Meta', 'ModelFilter', request.model || 'ALL']),
    csvRow(['Meta', 'OutcomeFilter', request.outcome || 'ALL']),
    csvRow(['Meta', 'ExportedAtUTC', exportedAt.toISOString()]),
    '',
  ]

  if (platformSummary) {
    lines.push(
      csvRow(['PlatformSummary', 'TotalRequests', 'Succeeded', 'Fallback', 'Failed', 'TotalTokens', 'EstimatedCostUSD', 'AvgLatencyMs']),
      csvRow([
        'PlatformSummary',
        platformSummary.totalRequests ?? 0,
        platformSummary.succeeded ?? 0,
        platformSummary.fallback ?? 0,
        platformSummary.failed ?? 0,
        platformSummary.totalTokens ?? 0,
        platformSummary.estimatedCostUsd ?? '',
        platformSummary.avgLatencyMs ?? '',
      ]),
      '',
    )
  }

  lines.push(
    csvRow(['Region', 'DisplayName', 'Provider', 'Model', 'Status', 'Requests', 'Succeeded', 'Fallback', 'Failed', 'TotalTokens', 'EstimatedCostUSD', 'AvgLatencyMs']),
  )
  for (const r of regions) {
    lines.push(csvRow([
      r.regionKey ?? '',
      r.displayName ?? '',
      r.provider ?? '',
      r.modelName ?? '',
      r.enabled === false || r.provider === 'DISABLED' ? 'Disabled' : 'Active',
      r.requests ?? 0,
      r.succeeded ?? 0,
      r.fallback ?? 0,
      r.failed ?? 0,
      r.totalTokens ?? 0,
      r.estimatedCostUsd ?? '',
      r.avgLatencyMs ?? '',
    ]))
  }
  lines.push('')

  lines.push(
    csvRow(['Enterprise', 'RegionKey', 'TotalRequests', 'AIRequests', 'FallbackRequests', 'TotalTokens', 'EstimatedCostUSD']),
  )
  for (const row of enterpriseUsage) {
    lines.push(csvRow([
      row.enterpriseName ?? (row.enterpriseId != null ? `#${row.enterpriseId}` : ''),
      row.regionKey ?? '',
      row.totalRequests ?? 0,
      row.aiRequests ?? 0,
      row.fallbackRequests ?? 0,
      row.totalTokens ?? 0,
      row.estimatedCostUsd ?? '',
    ]))
  }
  lines.push('')

  lines.push(
    csvRow(['ExecutionTimeUTC', 'ExecutionID', 'Mode', 'Agent', 'Provider', 'Model', 'ToolsCount', 'Tools', 'LatencyMs', 'InputTokens', 'OutputTokens', 'CostStatus', 'EstimatedCostUSD', 'Outcome', 'FailureCategory']),
  )
  for (const row of (data?.executions ?? [])) {
    lines.push(csvRow([
      row.startedAt ?? '',
      row.id ?? '',
      row.mode ?? '',
      row.agentName ?? row.mode ?? '',
      row.provider ?? '',
      row.model ?? '',
      row.nativeToolCount ?? 0,
      Array.isArray(row.tools) ? row.tools.join(' | ') : '',
      row.latencyMs ?? '',
      row.inputTokens ?? '',
      row.outputTokens ?? '',
      row.costStatus ?? '',
      row.estimatedCostUsd ?? '',
      row.outcome ?? '',
      row.failureCategory ?? '',
    ]))
  }

  return {
    filename: `jobvibe-ai-usage-report-${dateStamp}.csv`,
    content: `\uFEFF${lines.join('\r\n')}\r\n`,
  }
}

export function buildPlatformRegionSummary(serverSummary, regions = []) {
  if (serverSummary && typeof serverSummary === 'object') {
    return {
      totalRequests: Number(serverSummary.totalRequests ?? serverSummary.requests ?? 0),
      succeeded: Number(serverSummary.succeeded ?? 0),
      fallback: Number(serverSummary.fallback ?? 0),
      failed: Number(serverSummary.failed ?? 0),
      totalTokens: Number(serverSummary.totalTokens ?? 0),
      estimatedCostUsd: serverSummary.estimatedCostUsd ?? null,
      avgLatencyMs: serverSummary.avgLatencyMs ?? null,
    }
  }
  if (!Array.isArray(regions) || regions.length === 0) return null

  let totalRequests = 0
  let succeeded = 0
  let fallback = 0
  let failed = 0
  let totalTokens = 0
  let costSum = 0
  let hasCost = false
  let weightedLatencySum = 0
  let weightedLatencyCount = 0
  let unweightedLatencySum = 0
  let unweightedLatencyCount = 0

  for (const region of regions) {
    const reqs = Number(region?.requests ?? 0)
    totalRequests += reqs
    succeeded += Number(region?.succeeded ?? 0)
    fallback += Number(region?.fallback ?? 0)
    failed += Number(region?.failed ?? 0)
    totalTokens += Number(region?.totalTokens ?? 0)
    if (region?.estimatedCostUsd != null && Number.isFinite(Number(region.estimatedCostUsd))) {
      hasCost = true
      costSum += Number(region.estimatedCostUsd)
    }
    if (region?.avgLatencyMs != null && Number.isFinite(Number(region.avgLatencyMs))) {
      const latency = Number(region.avgLatencyMs)
      unweightedLatencySum += latency
      unweightedLatencyCount += 1
      if (reqs > 0) {
        weightedLatencySum += latency * reqs
        weightedLatencyCount += reqs
      }
    }
  }

  return {
    totalRequests,
    succeeded,
    fallback,
    failed,
    totalTokens,
    estimatedCostUsd: hasCost ? Number(costSum.toFixed(6)) : null,
    avgLatencyMs: weightedLatencyCount > 0
      ? Math.round(weightedLatencySum / weightedLatencyCount)
      : unweightedLatencyCount > 0
        ? Math.round(unweightedLatencySum / unweightedLatencyCount)
        : null,
  }
}

export function groupEnterpriseUsage(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return []
  const map = new Map()
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]
    const key = row?.enterpriseId != null
      ? `ent:${row.enterpriseId}`
      : row?.enterpriseName
        ? `name:${row.enterpriseName}`
        : `row:${i}`
    let group = map.get(key)
    if (!group) {
      group = {
        key,
        enterpriseId: row?.enterpriseId ?? null,
        enterpriseName: row?.enterpriseName ?? null,
        totalRequests: 0,
        aiRequests: 0,
        fallbackRequests: 0,
        totalTokens: 0,
        hasCost: false,
        costSum: 0,
        regions: [],
      }
      map.set(key, group)
    }
    group.totalRequests += Number(row?.totalRequests ?? 0)
    group.aiRequests += Number(row?.aiRequests ?? 0)
    group.fallbackRequests += Number(row?.fallbackRequests ?? 0)
    group.totalTokens += Number(row?.totalTokens ?? 0)
    if (row?.estimatedCostUsd != null && Number.isFinite(Number(row.estimatedCostUsd))) {
      group.hasCost = true
      group.costSum += Number(row.estimatedCostUsd)
    }
    group.regions.push(row)
  }

  return [...map.values()].map(({ hasCost, costSum, ...rest }) => ({
    ...rest,
    estimatedCostUsd: hasCost ? Number(costSum.toFixed(6)) : null,
  }))
}
