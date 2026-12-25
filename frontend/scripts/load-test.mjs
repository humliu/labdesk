import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const outputDir = path.resolve(here, '../../docs/testing')
await mkdir(outputDir, { recursive: true })

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, value, index, all) => {
  if (value.startsWith('--')) pairs.push([value.slice(2), all[index + 1]])
  return pairs
}, []))
const apiBase = (args.baseUrl || 'http://127.0.0.1:8080/api').replace(/\/$/, '')
const durationSeconds = Number(args.duration || 300)
const concurrency = Number(args.users || 30)
const outputFile = path.resolve(outputDir, args.output || 'load-test-summary.json')

async function request(pathname, { method = 'GET', token, body } = {}) {
  const started = performance.now()
  try {
    const response = await fetch(`${apiBase}${pathname}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
    const payload = await response.json()
    return { ok: response.ok && payload.success, status: response.status, data: payload.data, code: payload.code, ms: performance.now() - started }
  } catch (error) {
    return { ok: false, status: 0, code: 'NETWORK_ERROR', message: error.message, ms: performance.now() - started }
  }
}

async function login(username, password) {
  const result = await request('/auth/login', { method: 'POST', body: { username, password } })
  if (!result.ok) throw new Error(`Login failed for ${username}: ${result.code}`)
  return result.data.token
}

function percentile(sorted, ratio) {
  if (!sorted.length) return 0
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1)
  return sorted[index]
}

function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b)
  const mean = samples.reduce((sum, value) => sum + value, 0) / Math.max(samples.length, 1)
  return {
    samples: samples.length,
    minMs: Number((sorted[0] || 0).toFixed(1)),
    meanMs: Number(mean.toFixed(1)),
    p50Ms: Number(percentile(sorted, 0.50).toFixed(1)),
    p95Ms: Number(percentile(sorted, 0.95).toFixed(1)),
    p99Ms: Number(percentile(sorted, 0.99).toFixed(1)),
    maxMs: Number((sorted.at(-1) || 0).toFixed(1)),
  }
}

const managerToken = await login('equipadmin', 'Equip@LabDesk2026')
const studentToken = await login('student01', 'Student@LabDesk2026')

// Warm up JWT validation, connection pools, and JIT before the measured window.
for (let index = 0; index < 30; index++) {
  await Promise.all(Array.from({ length: concurrency }, (_, worker) =>
    request(['/equipments', '/dashboard', '/reservations'][(index + worker) % 3], { token: managerToken })))
}

console.log(`Read load test: ${concurrency} concurrent users for ${durationSeconds}s...`)
const readSamples = []
const readFailures = []
let totalReadRequests = 0
const deadline = performance.now() + durationSeconds * 1000
let lastProgress = performance.now()

async function virtualUser(workerId) {
  let iteration = 0
  while (performance.now() < deadline) {
    const endpoint = ['equipments', 'dashboard', 'reservations'][(iteration + workerId) % 3]
    const result = await request(`/${endpoint}`, { token: managerToken })
    totalReadRequests += 1
    if (result.ok) readSamples.push(result.ms)
    else readFailures.push({ endpoint, status: result.status, code: result.code })
    iteration += 1
    if (workerId === 0 && performance.now() - lastProgress >= 15000) {
      lastProgress = performance.now()
      console.log(`  progress: ${totalReadRequests} requests, ${readFailures.length} errors, elapsed ${Math.round((durationSeconds * 1000 - (deadline - performance.now())) / 1000)}s`)
    }
  }
}

const readStarted = performance.now()
await Promise.all(Array.from({ length: concurrency }, (_, worker) => virtualUser(worker)))
const readElapsedSeconds = (performance.now() - readStarted) / 1000
const readSummary = summarize(readSamples)
console.log(`Read phase: ${totalReadRequests} requests, p95 ${readSummary.p95Ms} ms, errors ${readFailures.length}`)

// Write benchmark: 30 users submit non-overlapping windows across three fresh devices.
const categories = await request('/categories', { token: managerToken })
const categoryId = categories.data[0].id
const runTag = Date.now()
const devices = []
for (let index = 0; index < 3; index++) {
  const created = await request('/equipments', {
    method: 'POST', token: managerToken,
    body: {
      assetCode: `LOAD-${runTag}-${index + 1}`,
      name: `并发性能测试设备 ${index + 1}`,
      categoryId,
      brandModel: 'LOAD-TEST',
      location: '性能测试专用数据区',
      description: '由自动化负载脚本创建的临时性能测试设备。',
      maxDurationMinutes: 60,
    },
  })
  if (!created.ok) throw new Error(`Cannot create load-test device: ${created.code}`)
  devices.push(created.data)
}

function localDate(offsetDays) {
  const date = new Date()
  date.setMilliseconds(0)
  date.setSeconds(0)
  date.setMinutes(0)
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + offsetDays)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const writeJobs = Array.from({ length: concurrency }, (_, index) => {
  const device = devices[index % devices.length]
  const dayOffset = 1 + Math.floor(index / devices.length)
  const date = localDate(dayOffset)
  return {
    equipmentId: device.id,
    startTime: `${date}T10:00:00`,
    endTime: `${date}T11:00:00`,
    purpose: `并发写入性能验收 ${String(index + 1).padStart(2, '0')}`,
  }
})
let openGate
const gatePromise = new Promise((resolve) => { openGate = resolve })
const writeTasks = writeJobs.map(async (job) => {
  await gatePromise
  return request('/reservations', { method: 'POST', token: studentToken, body: job })
})
openGate()
const finalWriteResults = await Promise.all(writeTasks)

const successfulCreates = finalWriteResults.filter((item) => item.ok)
const writeFailures = finalWriteResults.filter((item) => !item.ok)
const pending = await request('/reservations?status=PENDING', { token: managerToken })
for (const item of pending.data || []) {
  if (item.purpose.startsWith('并发写入性能验收')) {
    await request(`/reservations/${item.id}/cancel`, { method: 'PATCH', token: studentToken, body: { note: '性能测试清理' } })
  }
}
for (const device of devices) {
  await request(`/equipments/${device.id}/status`, { method: 'PATCH', token: managerToken, body: { status: 'RETIRED' } })
}

const writeSummary = summarize(successfulCreates.map((item) => item.ms))
const result = {
  executedAt: new Date().toISOString(),
  apiBase,
  environment: {
    application: 'Spring Boot 4.2.1 / Java 25 runtime (Java 21 target)',
    database: 'MySQL 8.0.45 (isolated local instance)',
    client: `Node.js ${process.version}, 30 concurrent virtual users`,
  },
  readPhase: {
    durationSeconds: Number(readElapsedSeconds.toFixed(2)),
    concurrency,
    endpoints: ['GET /api/equipments', 'GET /api/dashboard', 'GET /api/reservations'],
    totalRequests: totalReadRequests,
    successfulRequests: readSamples.length,
    failedRequests: readFailures.length,
    errorRatePercent: Number((readFailures.length / Math.max(totalReadRequests, 1) * 100).toFixed(4)),
    throughputRequestsPerSecond: Number((totalReadRequests / readElapsedSeconds).toFixed(1)),
    latency: readSummary,
    failures: readFailures.slice(0, 10),
  },
  writePhase: {
    type: '30 concurrent non-overlapping reservation submissions across 3 devices',
    totalRequests: finalWriteResults.length,
    successfulRequests: successfulCreates.length,
    failedRequests: writeFailures.length,
    latency: writeSummary,
    failures: writeFailures.slice(0, 10),
  },
  targetCheck: {
    readP95AtMost500Ms: readSummary.p95Ms <= 500,
    writeP95AtMost1000Ms: writeSummary.p95Ms <= 1000,
    errorRateBelow1Percent: readFailures.length / Math.max(totalReadRequests, 1) < 0.01,
    allWritesSucceeded: successfulCreates.length === finalWriteResults.length,
  },
}
await writeFile(outputFile, JSON.stringify(result, null, 2), 'utf8')
console.log(JSON.stringify({ readPhase: result.readPhase, writePhase: result.writePhase, targetCheck: result.targetCheck }, null, 2))
