import mongoose from 'mongoose';
import { env, integrationFlags } from './env';
import type { DatabaseStatus } from '../types';

export async function connectDatabase(): Promise<boolean> {
  mongoose.set('bufferCommands', false);

  if (!integrationFlags.hasMongoUri) {
    console.info('[Database] MONGODB_URI not provided. Continuing in Demo Mode without database.');
    return false;
  }

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.info('[Database] Connected to MongoDB.');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown MongoDB error';
    console.warn(`[Database] Failed to connect to MongoDB (${message}). Falling back to Demo Mode.`);
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus(): DatabaseStatus {
  const readyState = mongoose.connection.readyState;
  const connected = readyState === 1;

  let statusLabel: DatabaseStatus['statusLabel'] = 'demo-fallback';
  if (connected) {
    statusLabel = 'connected';
  } else if (readyState === 2) {
    statusLabel = 'connecting';
  } else if (integrationFlags.hasMongoUri) {
    statusLabel = 'disconnected';
  }

  return {
    configured: integrationFlags.hasMongoUri,
    connected,
    readyState,
    statusLabel,
  };
}
