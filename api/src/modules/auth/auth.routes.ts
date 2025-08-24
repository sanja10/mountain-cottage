// src/modules/auth/auth.routes.ts
import { Router } from 'express';
import { login, register, changePassword } from './auth.controller.js';

const router = Router();
router.post('/login', login);
router.post('/register', register);
router.post('/change-password', changePassword);

// pomoćni ping ruta (opciono)
router.get('/_ping', (_req, res) => res.json({ ok: true }));

export default router;
