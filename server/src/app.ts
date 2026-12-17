import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { env } from './config/env';
import { AppError, errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimiter';
import { requestLogger } from './middleware/requestLogger';
import apiRouter from './routes';

export function createApp() {
  const app = express();

  const normalizeOrigin = (value: string) => value.trim().replace(/\/+$/, '');

  const devDefaultOrigins =
    env.NODE_ENV !== 'production'
      ? [
          'http://localhost:3000',
          'http://127.0.0.1:3000',
          'http://localhost:5173',
          'http://127.0.0.1:5173',
          'https://ais-dev-*.*.run.app',
          'https://ais-pre-*.*.run.app',
        ]
      : [];

  const allowedOrigins = Array.from(
    new Set([
      ...env.CLIENT_ORIGIN.split(',').map(normalizeOrigin).filter(Boolean),
      ...devDefaultOrigins,
    ])
  );

  const isOriginAllowed = (origin?: string) => {
    if (!origin || allowedOrigins.includes('*')) {
      return true;
    }

    const normalized = normalizeOrigin(origin);
    return allowedOrigins.some((pattern) => {
      if (pattern === normalized) {
        return true;
      }

      // Support wildcard host patterns such as https://*.vercel.app for preview deployments
      if (pattern.includes('*')) {
        const escaped = pattern
          .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
          .replace(/\*/g, '[^.]+');
        return new RegExp(`^${escaped}$`).test(normalized);
      }

      return false;
    });
  };

  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(requestLogger);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(`Origin ${origin} is not allowed by CORS policy.`, 403, 'CORS_FORBIDDEN'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.use('/api', apiRateLimiter, apiRouter);

  const candidateDistPaths = [
    path.resolve(process.cwd(), 'client/dist'),
    path.resolve(__dirname, '../../client/dist'),
  ];
  const clientDistPath = candidateDistPaths.find((candidate) =>
    fs.existsSync(path.join(candidate, 'index.html'))
  );

  if (clientDistPath) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        service: 'RythuVani AI API',
        health: '/api/health',
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
