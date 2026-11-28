import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Load the local file from server/ regardless of the working directory.
// Deployment-provided variables take precedence over the local file.
dotenv.config({ path: path.join(root, '.env'), quiet: true });

const text = z.string().trim().min(1);
const secret = z.string().min(1);
const integer = text.regex(/^\d+$/).transform(Number).pipe(z.number().int().safe());
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: integer.pipe(z.number().min(1).max(65535)),
  MONGO_URI: text.regex(/^mongodb(?:\+srv)?:\/\//),
  JWT_SECRET: secret,
  JWT_EXPIRES_IN: text,
  CLIENT_ORIGIN: text,
  UPLOAD_DIR: text,
  CLIENT_DIST: text,
  SSR_ENTRY: text,
  SITE_URL: z.string().optional(),
  GOOGLE_SITE_VERIFICATION: z.string().optional(),
  ADMIN_NAME: text,
  ADMIN_EMAIL: text.email(),
  ADMIN_PASSWORD: secret.min(8),
  ADMIN_PHONE: text,
  GCS_BUCKET: z.string().trim().optional(),
  GCS_PROJECT_ID: z.string().trim().optional(),
  GCS_KEY_FILE: z.string().trim().optional(),
  GCS_CLIENT_EMAIL: z.union([z.literal(''), z.string().email()]).optional(),
  GCS_PRIVATE_KEY: z.string().optional(),
  GCS_UPLOAD_URL_TTL_SECONDS: integer.pipe(z.number().min(60).max(3600)).optional(),
  GCS_READ_URL_TTL_SECONDS: integer.pipe(z.number().min(30).max(900)).optional(),
  GCS_MAX_UPLOAD_BYTES: integer.pipe(z.number().min(1).max(20 * 1024 * 1024)).optional(),
}).superRefine((env, ctx) => {
  if (env.GCS_BUCKET) {
    for (const key of ['GCS_UPLOAD_URL_TTL_SECONDS', 'GCS_READ_URL_TTL_SECONDS', 'GCS_MAX_UPLOAD_BYTES']) {
      if (env[key] === undefined) ctx.addIssue({ code: 'custom', path: [key], message: 'Required when GCS_BUCKET is set' });
    }
  }
  if (Boolean(env.GCS_CLIENT_EMAIL) !== Boolean(env.GCS_PRIVATE_KEY)) {
    ctx.addIssue({ code: 'custom', path: ['GCS_PRIVATE_KEY'], message: 'Provide both GCS_CLIENT_EMAIL and GCS_PRIVATE_KEY' });
  }
  if (env.GCS_KEY_FILE && env.GCS_CLIENT_EMAIL) {
    ctx.addIssue({ code: 'custom', path: ['GCS_KEY_FILE'], message: 'Choose either a key file or inline credentials' });
  }
});

export function buildConfig(source) {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))];
    // Report variable names only, never environment values.
    throw new Error(`Missing or invalid environment variables: ${names.join(', ')}. Configure server/.env using server/.env.example.`);
  }
  const env = parsed.data;
  if (env.NODE_ENV === 'production' && (env.JWT_SECRET.length < 32 || /^(change|replace)[-_ ]/i.test(env.JWT_SECRET))) {
    throw new Error('JWT_SECRET must be a non-placeholder secret of at least 32 characters in production.');
  }
  return {
    port: env.PORT,
    mongoUri: env.MONGO_URI,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    clientOrigin: env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).join(','),
    uploadDir: path.resolve(root, env.UPLOAD_DIR),
    clientDist: path.resolve(root, env.CLIENT_DIST),
    ssrEntry: path.resolve(root, env.SSR_ENTRY),
    siteUrl: env.SITE_URL?.trim().replace(/\/+$/, ''),
    googleVerification: env.GOOGLE_SITE_VERIFICATION,
    gcs: {
      bucket: env.GCS_BUCKET,
      projectId: env.GCS_PROJECT_ID,
      keyFile: env.GCS_KEY_FILE ? path.resolve(root, env.GCS_KEY_FILE) : undefined,
      clientEmail: env.GCS_CLIENT_EMAIL,
      privateKey: env.GCS_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      uploadUrlTtlSeconds: env.GCS_UPLOAD_URL_TTL_SECONDS,
      readUrlTtlSeconds: env.GCS_READ_URL_TTL_SECONDS,
      maxUploadBytes: env.GCS_MAX_UPLOAD_BYTES,
    },
    admin: {
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL.toLowerCase(),
      password: env.ADMIN_PASSWORD,
      phone: env.ADMIN_PHONE,
    },
  };
}

export const config = buildConfig(process.env);
