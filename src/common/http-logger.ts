type RequestLike = {
  method: string;
  originalUrl?: string;
  url: string;
  user?: { userId?: string; email?: string };
  authReason?: string;
  authMs?: number;
};

type ResponseLike = {
  statusCode: number;
  on: (event: string, listener: () => void) => void;
};

export function httpLogger(
  req: RequestLike,
  res: ResponseLike,
  next: () => void,
) {
  if (req.method === 'OPTIONS') {
    return next();
  }

  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
    const path = req.originalUrl || req.url;
    const userLabel = req.user?.email || req.user?.userId || 'guest';
    const authTiming =
      typeof req.authMs === 'number' ? ` | auth: ${req.authMs}ms` : '';
    const reason = req.authReason ? ` [${req.authReason}]` : '';

    console.log(
      `[${time}] ${req.method} ${path} -> ${res.statusCode} (${duration}ms)${authTiming} | user: ${userLabel}${reason}`,
    );
  });

  next();
}