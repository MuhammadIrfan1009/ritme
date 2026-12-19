import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { env } from './config/env.js';
import { authenticate } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import profileRoutes from './routes/profileRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import subtaskRoutes from './routes/subtaskRoutes.js';
import statsRoutes from './routes/statsRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(__dirname, '../../frontend');

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = new Set([
  `http://localhost:${env.PORT}`,
  `http://127.0.0.1:${env.PORT}`,
]);

if (process.env.VERCEL_URL) {
  allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
}
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}
if (process.env.APP_URL) {
  allowedOrigins.add(process.env.APP_URL.replace(/\/+$/, ''));
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        connectSrc: ["'self'", env.SUPABASE_URL, 'https://cdn.jsdelivr.net'],
        imgSrc: ["'self'", 'data:', 'https:'],
      },
    },
  })
);
app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const host = req.headers.host;
    const isSameHost =
      Boolean(origin && host) &&
      (origin === `https://${host}` || origin === `http://${host}`);

    if (!origin || allowedOrigins.has(origin) || isSameHost) {
      return callback(null, {
        origin: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: false,
      });
    }
    const err = new Error('Origin not allowed by CORS');
    err.statusCode = 403;
    err.code = 'CORS_FORBIDDEN';
    return callback(err);
  })
);
app.use(express.json());

const rateLimitMessage = {
  success: false,
  error: {
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests, please try again later.',
  },
};

const ipLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage,
});

const userLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage,
});

app.get('/api/health', ipLimiter, (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
    },
  });
});

app.get('/api/config', ipLimiter, (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      supabaseUrl: env.SUPABASE_URL,
      supabaseAnonKey: env.SUPABASE_ANON_KEY,
    },
  });
});

app.use('/api/profile', ipLimiter, authenticate, userLimiter, profileRoutes);
app.use('/api/tasks', ipLimiter, authenticate, userLimiter, taskRoutes);
app.use('/api/subtasks', ipLimiter, authenticate, userLimiter, subtaskRoutes);
app.use('/api/stats', ipLimiter, authenticate, userLimiter, statsRoutes);

app.use('/api', (req, res, next) => {
  const err = new Error(`API route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  err.code = 'NOT_FOUND';
  next(err);
});

const STATIC_ASSET_CACHE_RE = /^\/(?:favicon\.ico|assets\/(?:icons|brand)\/)/;

app.get('/favicon.ico', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=604800');
  res.type('image/x-icon');
  res.sendFile(path.join(frontendDir, 'favicon.ico'));
});

app.use(
  express.static(frontendDir, {
    setHeaders(res, filePath) {
      const rel = `/${path.relative(frontendDir, filePath).replace(/\\/g, '/')}`;
      if (STATIC_ASSET_CACHE_RE.test(rel)) {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      }
    },
  })
);

app.use((req, res, next) => {
  if (/\.(ico|svg|png)$/i.test(req.path)) {
    return res.status(404).type('text/plain').send('Not Found');
  }
  return next();
});

app.use(errorHandler);

export default app;
