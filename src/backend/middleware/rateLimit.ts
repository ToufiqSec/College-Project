import { NextFunction, Response } from 'express';
import { AuthRequest } from './auth.ts';

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

export function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const key = `${req.path}:${req.user?.uid || req.ip || 'anon'}`;
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (bucket.count >= maxRequests) {
      return res.status(429).json({
        error: 'Rate limit exceeded. Please wait briefly before submitting another request.',
      });
    }

    bucket.count += 1;
    next();
  };
}
