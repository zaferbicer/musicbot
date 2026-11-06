import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { JwtUser } from '../types/domain.js';

export function signToken(user: JwtUser) {
  return jwt.sign(user, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

export function verifyToken(token: string): JwtUser {
  return jwt.verify(token, env.JWT_SECRET) as JwtUser;
}
