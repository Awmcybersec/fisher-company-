import crypto from 'crypto';
import type { Request } from 'express';
import type { UserAccount, UserRole } from '../src/types';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export type PublicUser = Omit<UserAccount, 'passwordHash' | 'verificationCode'> & {
  passwordHash: '';
  verificationCode?: string;
};

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours

function getSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  return EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexDigest, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signToken(userId: string, role: UserRole): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: AuthTokenPayload = {
    sub: userId,
    role,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string): AuthTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf('.')) return null;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!payload || typeof payload.sub !== 'string' || typeof payload.exp !== 'number') {
      return null;
    }
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function sanitizeUser(user: UserAccount, viewerId?: string | null, isAdmin = false): PublicUser {
  const copy: PublicUser = {
    id: user.id,
    fullName: user.fullName,
    email: viewerId === user.id || isAdmin ? user.email : '',
    phone: viewerId === user.id || isAdmin || user.verified ? user.phone : '',
    passwordHash: '',
    role: user.role,
    businessName: user.businessName,
    location: user.location,
    bio: user.bio,
    verified: user.verified,
    accountStatus: user.accountStatus,
    isDemo: user.isDemo,
    createdAt: user.createdAt,
  };
  if (viewerId === user.id && user.verificationCode) {
    copy.verificationCode = user.verificationCode;
  }
  return copy;
}

export function hasForbiddenPaymentFields(obj: unknown): string | null {
  if (!obj || typeof obj !== 'object') return null;
  const pattern = /(pin|otp|password|passcode|cvv|secret)/i;
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (pattern.test(key)) return key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const nested = hasForbiddenPaymentFields(value);
      if (nested) return `${key}.${nested}`;
    }
  }
  return null;
}

export function isSellerRole(role: UserRole): boolean {
  return role === 'fisherman' || role === 'supplier' || role === 'trader';
}

export function isBuyerRole(role: UserRole): boolean {
  return role === 'buyer' || role === 'restaurant_hotel' || role === 'trader';
}
