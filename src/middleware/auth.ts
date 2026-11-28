import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

// Firebase ID-token verificatie zonder firebase-admin (dat crasht op Vercel via jwks-rsa → jose ESM).
const PROJECT_ID = firebaseConfig.projectId;
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

export interface FirebaseUser {
  uid: string;
  email?: string;
  [claim: string]: unknown;
}

export interface AuthRequest extends Request {
  user?: FirebaseUser;
}

export async function verifyFirebaseIdToken(token: string): Promise<FirebaseUser> {
  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: `https://securetoken.google.com/${PROJECT_ID}`,
    audience: PROJECT_ID,
    algorithms: ['RS256'],
  });
  if (!payload.sub) throw new Error('Token mist subject (uid).');
  return { ...payload, uid: payload.sub, email: payload.email as string | undefined };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Niet geautoriseerd: log eerst in met Google.' });
    return;
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    req.user = await verifyFirebaseIdToken(token);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Sessie verlopen of ongeldig token.' });
  }
};
