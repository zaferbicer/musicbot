import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { query } from '../db/pool.js';

interface UserRow {
  id: string;
  username: string;
  password_hash: string | null;
}

export async function registerUser(username: string, password?: string) {
  const id = nanoid();
  const hash = password ? await bcrypt.hash(password, 12) : null;
  const result = await query<UserRow>(
    'insert into users (id, username, password_hash) values ($1, $2, $3) returning id, username, password_hash',
    [id, username, hash]
  );
  return result.rows[0];
}

export async function authenticateUser(username: string, password?: string) {
  const result = await query<UserRow>('select id, username, password_hash from users where username = $1', [username]);
  const user = result.rows[0];
  if (!user) return null;
  if (user.password_hash && !(await bcrypt.compare(password ?? '', user.password_hash))) return null;
  return user;
}
