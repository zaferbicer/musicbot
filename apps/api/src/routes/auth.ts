import { Router } from 'express';
import { z } from 'zod';
import { authenticateUser, registerUser } from '../services/userService.js';
import { verifyTelegramInitData } from '../services/telegram.js';
import { signToken } from '../utils/auth.js';

const router = Router();
const credentialsSchema = z.object({ username: z.string().min(2).max(32), password: z.string().min(6).optional() });

router.post('/register', async (req, res, next) => {
  try {
    const input = credentialsSchema.parse(req.body);
    const user = await registerUser(input.username, input.password);
    res.status(201).json({ token: signToken({ id: user.id, username: user.username }), user: { id: user.id, username: user.username } });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const input = credentialsSchema.parse(req.body);
    const user = await authenticateUser(input.username, input.password);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ token: signToken({ id: user.id, username: user.username }), user: { id: user.id, username: user.username } });
  } catch (error) {
    next(error);
  }
});

router.post('/telegram', async (req, res, next) => {
  try {
    const initData = z.object({ initData: z.string() }).parse(req.body).initData;
    if (!verifyTelegramInitData(initData)) return res.status(401).json({ error: 'Invalid Telegram init data' });
    const params = new URLSearchParams(initData);
    const telegramUser = JSON.parse(params.get('user') ?? '{}');
    const username = telegramUser.username ?? `tg_${telegramUser.id}`;
    let user = await authenticateUser(username);
    if (!user) user = await registerUser(username);
    res.json({ token: signToken({ id: user.id, username: user.username }), user: { id: user.id, username: user.username } });
  } catch (error) {
    next(error);
  }
});

export default router;
