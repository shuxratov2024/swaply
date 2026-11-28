type Bucket = {
  timestamps: number[]
  lastSeen: number
}

type FailureRecord = {
  attempts: number
  lockedUntil: number
  lastAttempt: number
}

const MAX_BUCKETS = 10_000
const PRUNE_INTERVAL_MS = 60_000

const globalForRateLimit = globalThis as unknown as {
  __swaplyRateBuckets?: Map<string, Bucket>
  __swaplyAuthFailures?: Map<string, FailureRecord>
  __swaplyLastPrune?: number
}

const buckets = (globalForRateLimit.__swaplyRateBuckets ??= new Map<string, Bucket>())
const authFailures = (globalForRateLimit.__swaplyAuthFailures ??= new Map<string, FailureRecord>())

// Real substring/word patterns for automated clients, CLI tools, scrapers, and headless browsers
const BOT_USER_AGENT_PATTERNS = [
  /\b(bot|crawler|spider|scraper|slurp|archiver)\b/i,
  /\b(curl|wget|httpie|aria2|fetch|undici|axios|got|superagent)\b/i,
  /(python-requests|python-urllib|aiohttp|httpx|pycurl)/i,
  /(go-http-client|java\/\d|okhttp|apache-httpclient|ruby|perl|php\/)/i,
  /(scrapy|mechanize|beautifulsoup|jsoup)/i,
  /(headlesschrome|phantomjs|puppeteer|playwright|selenium|webdriver|nightmare)/i,
  /(postmanruntime|insomnia|hoppscotch|thunder-client)/i,
  /(nikto|sqlmap|nmap|masscan|zgrab|wpscan|dirbuster|gobuster)/i,
]

const SECURITY_SCANNER_PATTERNS = [
  /(nikto|sqlmap|nmap|masscan|zgrab|wpscan|dirbuster|gobuster|nessus|openvas|acunetix)/i,
]

function pruneMaps(now: number) {
  const lastPrune = globalForRateLimit.__swaplyLastPrune || 0
  if (now - lastPrune < PRUNE_INTERVAL_MS && buckets.size < MAX_BUCKETS) return
  globalForRateLimit.__swaplyLastPrune = now

  for (const [key, bucket] of buckets.entries()) {
    if (now - bucket.lastSeen > 15 * 60_000 || bucket.timestamps.length === 0) {
      buckets.delete(key)
    }
  }

  for (const [key, rec] of authFailures.entries()) {
    if (now - rec.lastAttempt > 30 * 60_000 && rec.lockedUntil < now) {
      authFailures.delete(key)
    }
  }

  // Hard cap safeguard against memory exhaustion attacks
  if (buckets.size > MAX_BUCKETS) {
    const excess = buckets.size - Math.floor(MAX_BUCKETS * 0.8)
    let removed = 0
    for (const key of buckets.keys()) {
      buckets.delete(key)
      removed++
      if (removed >= excess) break
    }
  }
}

export type RateLimitResult = {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterSec: number
  resetAt: number
}

/**
 * True sliding-window rate limiter with automatic memory pruning.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now()
  pruneMaps(now)

  const windowStart = now - windowMs
  const existing = buckets.get(key)

  if (!existing) {
    const resetAt = now + windowMs
    buckets.set(key, { timestamps: [now], lastSeen: now })
    return {
      allowed: true,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSec: 0,
      resetAt,
    }
  }

  // Filter out timestamps outside the current sliding window
  existing.timestamps = existing.timestamps.filter((ts) => ts > windowStart)
  existing.lastSeen = now

  if (existing.timestamps.length >= maxRequests) {
    const oldestInWindow = existing.timestamps[0] || now
    const resetAt = oldestInWindow + windowMs
    const retryAfterSec = Math.max(1, Math.ceil((resetAt - now) / 1000))
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      retryAfterSec,
      resetAt,
    }
  }

  existing.timestamps.push(now)
  const oldestInWindow = existing.timestamps[0] || now
  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - existing.timestamps.length),
    retryAfterSec: 0,
    resetAt: oldestInWindow + windowMs,
  }
}

/**
 * Resolve client IP safely, preferring edge/proxy-verified headers before x-forwarded-for.
 */
export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')
  if (cfIp) return cfIp.trim().slice(0, 64)

  const vercelIp = request.headers.get('x-vercel-forwarded-for')
  if (vercelIp) return vercelIp.split(',')[0].trim().slice(0, 64)

  const realIp = request.headers.get('x-real-ip')
  if (realIp) return realIp.trim().slice(0, 64)

  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim().slice(0, 64)

  return 'unknown'
}

export type BotAssessment = {
  isBot: boolean
  isMaliciousScanner: boolean
  score: number
  reasons: string[]
}

export function isBotUserAgent(userAgent?: string | null): boolean {
  if (!userAgent) return true
  const trimmed = userAgent.trim()
  if (trimmed.length < 8) return true
  return BOT_USER_AGENT_PATTERNS.some((pattern) => pattern.test(trimmed))
}

/**
 * Multi-signal bot & automated script risk assessment from request headers.
 */
export function assessBotRisk(request: Request): BotAssessment {
  const ua = request.headers.get('user-agent')?.trim() || ''
  const reasons: string[] = []
  let score = 0
  let isMaliciousScanner = false

  if (!ua) {
    score += 60
    reasons.push('missing_user_agent')
  } else if (ua.length < 10) {
    score += 45
    reasons.push('short_user_agent')
  }

  if (ua && SECURITY_SCANNER_PATTERNS.some((p) => p.test(ua))) {
    score += 100
    isMaliciousScanner = true
    reasons.push('security_scanner_ua')
  } else if (ua && BOT_USER_AGENT_PATTERNS.some((p) => p.test(ua))) {
    score += 55
    reasons.push('automated_client_ua')
  }

  // Real browsers normally send Accept & Accept-Language
  if (!request.headers.get('accept')) {
    score += 15
    reasons.push('missing_accept')
  }
  if (!request.headers.get('accept-language')) {
    score += 15
    reasons.push('missing_accept_language')
  }

  // Check Sec-Fetch-Site anomalies for state-changing requests
  const method = request.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') {
    const secFetchSite = request.headers.get('sec-fetch-site')
    if (secFetchSite === 'cross-site') {
      score += 40
      reasons.push('cross_site_mutation')
    }
  }

  return {
    isBot: score >= 45,
    isMaliciousScanner,
    score: Math.min(100, score),
    reasons,
  }
}

export function checkRateLimitWithBotProtection(
  key: string,
  maxNormal: number,
  maxBot: number,
  windowMs: number,
  userAgent?: string | null,
  botAssessment?: BotAssessment
): RateLimitResult & { isBot: boolean; isMaliciousScanner: boolean } {
  const isMaliciousScanner = botAssessment?.isMaliciousScanner || false
  const isBot = botAssessment ? botAssessment.isBot : isBotUserAgent(userAgent)

  if (isMaliciousScanner) {
    return {
      allowed: false,
      limit: 0,
      remaining: 0,
      retryAfterSec: 3600,
      resetAt: Date.now() + 3600_000,
      isBot: true,
      isMaliciousScanner: true,
    }
  }

  const limit = isBot ? Math.max(1, maxBot) : maxNormal
  const result = checkRateLimit(isBot ? `bot:${key}` : key, limit, windowMs)
  return { ...result, isBot, isMaliciousScanner: false }
}

/**
 * Per-account / identifier brute-force lockout protection (e.g. login & password reset).
 */
export function checkAuthLockout(identifier: string): {
  locked: boolean
  retryAfterSec: number
} {
  const now = Date.now()
  const key = identifier.toLowerCase().trim()
  const rec = authFailures.get(key)
  if (!rec) return { locked: false, retryAfterSec: 0 }
  if (rec.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
    }
  }
  return { locked: false, retryAfterSec: 0 }
}

export function recordAuthFailure(identifier: string, maxAttempts = 6, lockMs = 5 * 60_000) {
  const now = Date.now()
  const key = identifier.toLowerCase().trim()
  const rec = authFailures.get(key)
  if (!rec || now - rec.lastAttempt > 15 * 60_000) {
    authFailures.set(key, { attempts: 1, lockedUntil: 0, lastAttempt: now })
    return
  }
  rec.attempts += 1
  rec.lastAttempt = now
  if (rec.attempts >= maxAttempts) {
    rec.lockedUntil = now + lockMs
    rec.attempts = 0
  }
}

export function clearAuthFailures(identifier: string) {
  authFailures.delete(identifier.toLowerCase().trim())
}
