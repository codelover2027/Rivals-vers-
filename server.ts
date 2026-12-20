/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const VAULT_DIR = path.resolve(ROOT_DIR, 'cloud_vault');
const META_DIR = path.resolve(VAULT_DIR, '_meta');
const PORT = process.env.NODE_ENV === 'production' ? Number(process.env.PORT || 3000) : 3000;
const MAX_VAULT_FILE_BYTES = 8 * 1024 * 1024;
const BOOTSTRAPPED_ADMIN_EMAIL = 'magymaina2013@gmail.com';
const FILE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

interface VaultFileMeta {
  fileId: string;
  ownerUid: string;
  visibility: 'private' | 'public';
  mimeType: string;
  originalName: string;
  sizeBytes: number;
  uploadedAt: string;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface FirebaseConfigFile {
  projectId?: string;
}

let cachedProjectId: string | null = null;
async function getFirebaseProjectId(): Promise<string> {
  if (cachedProjectId) return cachedProjectId;
  const raw = await fs.readFile(path.resolve(ROOT_DIR, 'firebase-applet-config.json'), 'utf8');
  const parsed = JSON.parse(raw) as FirebaseConfigFile;
  if (!parsed.projectId) {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  cachedProjectId = parsed.projectId;
  return cachedProjectId;
}

let certCache: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

function fetchGoogleCerts(): Promise<{ certs: Record<string, string>; maxAgeSec: number }> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`Cert fetch failed with status ${res.statusCode}`));
          return;
        }
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            const certs = JSON.parse(body) as Record<string, string>;
            const cc = res.headers['cache-control'] || '';
            const match = cc.match(/max-age=(\d+)/i);
            const maxAgeSec = match ? Math.max(60, Number(match[1])) : 3600;
            resolve({ certs, maxAgeSec });
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
  });
}

async function getCertByKid(kid: string): Promise<string | null> {
  const now = Date.now();
  if (now < certCache.expiresAt && certCache.certs[kid]) {
    return certCache.certs[kid];
  }
  const { certs, maxAgeSec } = await fetchGoogleCerts();
  certCache = {
    certs,
    expiresAt: now + maxAgeSec * 1000,
  };
  return certs[kid] || null;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad === 0 ? normalized : normalized + '='.repeat(4 - pad);
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm or missing key ID');
  }

  const certPem = await getCertByKid(header.kid);
  if (!certPem) {
    throw new Error('Unknown signing certificate');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = decodeBase64Url(sigB64);
  const validSig = verifier.verify(certPem, signature);
  if (!validSig) {
    throw new Error('Invalid Firebase ID token signature');
  }

  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  const projectId = await getFirebaseProjectId();
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Token issuer mismatch');
  }
  if (typeof payload.sub !== 'string' || !payload.sub) {
    throw new Error('Token missing subject');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Token issued in the future');
  }
  if (payload.email_verified !== true) {
    throw new Error('Verified email required');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: true,
  };
}

function isBootstrappedAdmin(user: VerifiedFirebaseUser): boolean {
  return (
    user.emailVerified &&
    user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

function resolveVaultFilePath(fileId: string): string {
  if (!FILE_ID_RE.test(fileId)) {
    throw new Error('Invalid fileId format');
  }
  const resolved = path.resolve(VAULT_DIR, `${fileId}.bin`);
  if (!resolved.startsWith(VAULT_DIR + path.sep)) {
    throw new Error('Path traversal blocked');
  }
  return resolved;
}

function resolveMetaPath(fileId: string): string {
  if (!FILE_ID_RE.test(fileId)) {
    throw new Error('Invalid fileId format');
  }
  const resolved = path.resolve(META_DIR, `${fileId}.json`);
  if (!resolved.startsWith(META_DIR + path.sep)) {
    throw new Error('Path traversal blocked');
  }
  return resolved;
}

function sanitizeSafeMime(raw: string | undefined): string {
  const clean = (raw || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (
    clean === 'text/html' ||
    clean === 'image/svg+xml' ||
    clean === 'application/xhtml+xml' ||
    clean === 'application/javascript' ||
    clean === 'text/javascript'
  ) {
    return 'application/octet-stream';
  }
  return clean.slice(0, 96) || 'application/octet-stream';
}

function isInlineSafeImage(mime: string): boolean {
  return (
    mime === 'image/png' ||
    mime === 'image/jpeg' ||
    mime === 'image/webp' ||
    mime === 'image/gif'
  );
}

async function authenticateRequest(req: express.Request): Promise<VerifiedFirebaseUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  return verifyFirebaseIdToken(token);
}

async function startServer() {
  await fs.mkdir(VAULT_DIR, { recursive: true });
  await fs.mkdir(META_DIR, { recursive: true });

  const app = express();
  app.disable('x-powered-by');

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, vaultReady: true });
  });

  // Upload binary / large cloud file
  app.post(
    '/api/cloud-files/:fileId',
    express.raw({ limit: MAX_VAULT_FILE_BYTES, type: '*/*' }),
    async (req, res) => {
      try {
        const user = await authenticateRequest(req);
        if (!user) {
          res.status(401).json({ error: 'Authentication required' });
          return;
        }

        const fileId = String(req.params.fileId || '');
        if (!FILE_ID_RE.test(fileId)) {
          res.status(400).json({ error: 'Invalid fileId' });
          return;
        }

        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
        if (bodyBuf.length === 0 || bodyBuf.length > MAX_VAULT_FILE_BYTES) {
          res.status(400).json({ error: 'File size must be between 1 byte and 8 MB' });
          return;
        }

        const dataPath = resolveVaultFilePath(fileId);
        const metaPath = resolveMetaPath(fileId);

        // Prevent overwriting another user's file
        try {
          const existingRaw = await fs.readFile(metaPath, 'utf8');
          const existingMeta = JSON.parse(existingRaw) as VaultFileMeta;
          if (existingMeta.ownerUid !== user.uid && !isBootstrappedAdmin(user)) {
            res.status(403).json({ error: 'Permission denied' });
            return;
          }
        } catch {
          // New file
        }

        const rawVis = String(req.headers['x-file-visibility'] || 'private');
        const visibility: 'private' | 'public' = rawVis === 'public' ? 'public' : 'private';
        const rawNameHeader = String(req.headers['x-file-name'] || `${fileId}.bin`);
        const decodedName = decodeURIComponent(rawNameHeader).replace(/[^\w.\- ()]/g, '_').slice(0, 120);
        const mimeType = sanitizeSafeMime(String(req.headers['x-file-mime'] || req.headers['content-type']));

        const meta: VaultFileMeta = {
          fileId,
          ownerUid: user.uid,
          visibility,
          mimeType,
          originalName: decodedName || `${fileId}.bin`,
          sizeBytes: bodyBuf.length,
          uploadedAt: new Date().toISOString(),
        };

        await fs.writeFile(dataPath, bodyBuf);
        await fs.writeFile(metaPath, JSON.stringify(meta), 'utf8');

        res.status(201).json({ ok: true, fileId, sizeBytes: bodyBuf.length, mimeType });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Upload failed';
        res.status(400).json({ error: message });
      }
    }
  );

  // Download or preview binary cloud file
  app.get('/api/cloud-files/:fileId', async (req, res) => {
    try {
      const user = await authenticateRequest(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const fileId = String(req.params.fileId || '');
      if (!FILE_ID_RE.test(fileId)) {
        res.status(400).json({ error: 'Invalid fileId' });
        return;
      }

      const dataPath = resolveVaultFilePath(fileId);
      const metaPath = resolveMetaPath(fileId);

      let meta: VaultFileMeta;
      try {
        meta = JSON.parse(await fs.readFile(metaPath, 'utf8')) as VaultFileMeta;
      } catch {
        res.status(404).json({ error: 'Cloud file not found on server vault' });
        return;
      }

      if (
        meta.visibility !== 'public' &&
        meta.ownerUid !== user.uid &&
        !isBootstrappedAdmin(user)
      ) {
        res.status(403).json({ error: 'Permission denied' });
        return;
      }

      const content = await fs.readFile(dataPath);
      const safeFilename = meta.originalName.replace(/["\r\n]/g, '_');
      const disposition = isInlineSafeImage(meta.mimeType) && req.query.download !== '1'
        ? `inline; filename="${safeFilename}"`
        : `attachment; filename="${safeFilename}"`;

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', meta.mimeType);
      res.setHeader('Content-Disposition', disposition);
      res.setHeader('Cache-Control', 'private, max-age=60');
      res.send(content);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Download failed';
      res.status(500).json({ error: message });
    }
  });

  // Update file visibility in server vault
  app.patch('/api/cloud-files/:fileId', express.json({ limit: '4kb' }), async (req, res) => {
    try {
      const user = await authenticateRequest(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const fileId = String(req.params.fileId || '');
      if (!FILE_ID_RE.test(fileId)) {
        res.status(400).json({ error: 'Invalid fileId' });
        return;
      }

      const metaPath = resolveMetaPath(fileId);
      let meta: VaultFileMeta;
      try {
        meta = JSON.parse(await fs.readFile(metaPath, 'utf8')) as VaultFileMeta;
      } catch {
        res.status(404).json({ error: 'Cloud file not found' });
        return;
      }

      if (meta.ownerUid !== user.uid && !isBootstrappedAdmin(user)) {
        res.status(403).json({ error: 'Permission denied' });
        return;
      }

      const nextVisibility = req.body?.visibility === 'public' ? 'public' : 'private';
      meta.visibility = nextVisibility;
      await fs.writeFile(metaPath, JSON.stringify(meta), 'utf8');
      res.json({ ok: true, visibility: nextVisibility });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Update failed';
      res.status(400).json({ error: message });
    }
  });

  // Delete cloud file from server vault
  app.delete('/api/cloud-files/:fileId', async (req, res) => {
    try {
      const user = await authenticateRequest(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const fileId = String(req.params.fileId || '');
      if (!FILE_ID_RE.test(fileId)) {
        res.status(400).json({ error: 'Invalid fileId' });
        return;
      }

      const dataPath = resolveVaultFilePath(fileId);
      const metaPath = resolveMetaPath(fileId);

      try {
        const meta = JSON.parse(await fs.readFile(metaPath, 'utf8')) as VaultFileMeta;
        if (meta.ownerUid !== user.uid && !isBootstrappedAdmin(user)) {
          res.status(403).json({ error: 'Permission denied' });
          return;
        }
      } catch {
        // Already absent
      }

      await fs.rm(dataPath, { force: true });
      await fs.rm(metaPath, { force: true });
      res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Delete failed';
      res.status(400).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
