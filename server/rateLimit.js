// Small in-memory rate limiter. Counts reset when the server restarts.
// For several server instances, replace this with a shared store.
module.exports = function rateLimit({ windowMs, max, message, key }) {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [id, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(id);
    }
  }, windowMs).unref();

  return (req, res, next) => {
    const id = `${req.ip}|${key ? key(req) : ""}`;
    const now = Date.now();
    let entry = hits.get(id);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(id, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({
        message: message || "Too many attempts. Please wait and try again.",
      });
    }

    return next();
  };
};
