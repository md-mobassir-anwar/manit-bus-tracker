import rateLimit from "express-rate-limit";

/** Limits repeated wrong login attempts per IP. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Too many wrong login attempts. Please wait 15 minutes and try again.",
    },
  },
});

/** General rate limit for public and staff APIs. */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Too many requests. Please slow down and try again.",
    },
  },
});
