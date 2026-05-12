import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { createRoom, joinRoom, listPublicRooms } from '../services/roomService.js';

const router = Router();
const roomSchema = z.object({
  name: z.string().min(2).max(80),
  visibility: z.enum(['public', 'private']).default('public'),
  mediaUrl: z.string().url(),
  mediaProvider: z.enum(['youtube', 'mp4']).default('youtube')
});

router.get('/public', async (_req, res, next) => {
  try {
    res.json({ rooms: await listPublicRooms() });
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const input = roomSchema.parse(req.body);
    const room = await createRoom({ ...input, ownerId: req.user!.id });
    res.status(201).json({ room });
  } catch (error) {
    next(error);
  }
});

router.post('/:roomIdOrInvite/join', requireAuth, async (req, res, next) => {
  try {
    const room = await joinRoom(req.params.roomIdOrInvite, req.user!.id);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    res.json({ room });
  } catch (error) {
    next(error);
  }
});

export default router;
