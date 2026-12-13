import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from './db';

export type AuthUser = { id: number; name: string; email: string; role: 'user' | 'admin' };
declare global { namespace Express { interface Request { user?: AuthUser } } }
const secret = () => process.env.JWT_SECRET || 'development-only-secret-change-me';
export function signToken(user: AuthUser) { return jwt.sign(user, secret(), { expiresIn: '12h' }); }
export function authenticate(req: Request, res: Response, next: NextFunction) {
 const header = req.headers.authorization;
 if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
 try {
  const payload = jwt.verify(header.slice(7), secret()) as AuthUser;
  const user = db.prepare('SELECT id,name,email,role FROM users WHERE id = ?').get(payload.id) as AuthUser | undefined;
  if (!user) return res.status(401).json({ error: 'Invalid authentication token' });
  req.user = user; next();
 } catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
export function adminOnly(req: Request, res: Response, next: NextFunction) {
 if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
 next();
}
