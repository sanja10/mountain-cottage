// src/app.ts
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import path from 'node:path';
import fs from 'node:fs';

// ⬇️ OBAVEZNO: .js sufiks jer smo u NodeNext/ESM režimu
import authRoutes from './modules/auth/auth.routes.js';

// 1) Konekcija na Mongo
const mongoUri = process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/mc';
try {
  await mongoose.connect(mongoUri);
  console.log('[API] Mongo connected');
} catch (err) {
  console.error('[API] Mongo connect error:', err);
  process.exit(1);
}

// 2) Upload direktorijum
const uploadsDir = process.env.UPLOAD_DIR || 'uploads';
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 3) Express app + middlewares
const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(path.resolve(uploadsDir)));
app.use(
  rateLimit({
    windowMs: 60_000, // 1 min
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// 4) Health-check
app.get('/health', (_req, res) => {
  res.json({ ok: true, env: process.env.NODE_ENV ?? 'development' });
});

// 5) Rute
app.use('/auth', authRoutes); // login / register / change-password
console.log('[API] /auth routes mounted');

// 6) 404
app.use((_req, res) => {
  res.status(404).json({ message: 'Not Found' });
});

// 7) Global error handler
app.use((
  err: any,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction
) => {
  console.error('[API] Error:', err);
  const status = typeof err?.status === 'number' ? err.status : 500;
  res.status(status).json({ message: err?.message ?? 'Server error' });
});

export default app;
