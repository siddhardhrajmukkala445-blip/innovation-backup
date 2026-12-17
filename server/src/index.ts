import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { getCapabilities, logStartupEnvironmentWarnings } from './config/demoMode';
import { env } from './config/env';

async function bootstrap() {
  const dbConnected = await connectDatabase();
  const { demoMode } = getCapabilities(dbConnected);
  logStartupEnvironmentWarnings(dbConnected);

  const app = createApp();
  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.info(
      `[Server] RythuVani AI API listening on http://0.0.0.0:${env.PORT} (${env.NODE_ENV}) — ${demoMode.label}`
    );
  });

  server.on('error', async (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      console.error(
        `[Server] Port ${env.PORT} is already in use. Stop the process holding port ${env.PORT} or change PORT in server/.env.`
      );
    } else {
      console.error('[Server] HTTP server error:', error);
    }
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`[Server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase().catch(() => undefined);
      process.exit(0);
    });
    // Close idle keep-alive sockets immediately so tsx watch reloads don't hit EADDRINUSE
    server.closeAllConnections?.();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  console.error('[Server] Fatal startup failure:', error);
  process.exit(1);
});
