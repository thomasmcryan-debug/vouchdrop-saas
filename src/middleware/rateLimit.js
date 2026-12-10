export function createSlidingWindowRateLimiter({
  windowMs = 60_000,
  maxRequests = 60,
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || 'unknown',
  message = 'Too many requests. Please wait and retry.'
} = {}) {
  const buckets = new Map();
  const cleanup = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, list] of buckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (!fresh.length) buckets.delete(k);
      else buckets.set(k, fresh);
    }
  }, Math.max(windowMs, 30_000));
  if (typeof cleanup.unref === 'function') cleanup.unref();

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const cutoff = now - windowMs;
    const key = keyGenerator(req);
    const recent = (buckets.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({ error: message, code: 'RATE_LIMIT_EXCEEDED', retryAfterSeconds: retryAfter });
    }
    recent.push(now);
    buckets.set(key, recent);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - recent.length)));
    return next();
  };
}
