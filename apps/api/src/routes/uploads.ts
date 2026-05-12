import path from 'node:path';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { Router } from 'express';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const storage = multer.diskStorage({
  destination: env.UPLOAD_DIR,
  filename: (_req, file, cb) => cb(null, `${nanoid()}${path.extname(file.originalname)}`)
});
const upload = multer({
  storage,
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype === 'video/mp4')
});

router.post('/mp4', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'MP4 file is required' });
  res.status(201).json({ mediaProvider: 'mp4', mediaUrl: `${env.PUBLIC_MEDIA_URL}/${req.file.filename}` });
});

export default router;
