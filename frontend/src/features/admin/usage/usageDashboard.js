export const initialFilters = { range: '7d', agent: '', provider: '', model: '', outcome: '' }
export function usageRequest(filters, now = new Date()) {
  const days = ({ '24h': 1, '7d': 7, '30d': 30, '366d': 366 })[filters.range] ?? 7
  return { ...filters, from: new Date(now.getTime() - days * 86400000).toISOString(), to: now.toISOString() }
}
export function usageUrl(request, cursor) {
  const query = new URLSearchParams({ view: 'dashboard', from: request.from, to: request.to, limit: '20' })
  for (const key of ['agent', 'provider', 'model', 'outcome']) if (request[key]) query.set(key, request[key])
  if (cursor) query.set('cursor', cursor)
  return '/v2/admin/agent-usage?' + query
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
