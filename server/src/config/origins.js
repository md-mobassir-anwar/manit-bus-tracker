const devOriginPattern = /^http:\/\/(localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3}):5173$/;
const devServerOriginPattern = /^http:\/\/(localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3}):\d+$/;

function configuredOrigins() {
  const raw = process.env.CLIENT_URL || "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isAllowedOrigin(origin, reqHost = null) {
  if (!origin) return true;
  if (configuredOrigins().includes(origin)) return true;

  // Same-origin requests (e.g. when Express serves the built React app)
  if (reqHost) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === reqHost) return true;
    } catch {
      return false;
    }
  }

  if (process.env.NODE_ENV !== "production") {
    if (devOriginPattern.test(origin) || devServerOriginPattern.test(origin)) {
      return true;
    }
  }

  return false;
}
