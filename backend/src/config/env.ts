import dotenv from 'dotenv'

dotenv.config()

const rawSupabaseUrl = process.env.SUPABASE_URL || ''
const rawSupabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || ''

const isPlaceholderUrl = !rawSupabaseUrl || rawSupabaseUrl === 'your-supabase-url' || rawSupabaseUrl === 'https://placeholder.supabase.co'
const isPlaceholderKey = !rawSupabaseServiceKey || rawSupabaseServiceKey === 'your-supabase-service-key' || rawSupabaseServiceKey === 'placeholder-key'

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '3001', 10),
  DATABASE_URL: process.env.DATABASE_URL!,
  JWT_SECRET: process.env.JWT_SECRET!,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
  CORS_ORIGINS: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  UPLOAD_DIR: process.env.UPLOAD_DIR || 'uploads',
  PUBLIC_URL: process.env.PUBLIC_URL || '',
  SUPABASE_URL: isPlaceholderUrl ? 'https://placeholder.supabase.co' : rawSupabaseUrl,
  SUPABASE_SERVICE_KEY: isPlaceholderKey ? 'placeholder-key' : rawSupabaseServiceKey,
  SUPABASE_BUCKET: process.env.SUPABASE_BUCKET || 'uploads',
  // ponytail: no Supabase creds -> images land on local disk under UPLOAD_DIR, served at /uploads
  STORAGE_MOCK: isPlaceholderUrl || isPlaceholderKey,
  COOKIE_SECURE: process.env.COOKIE_SECURE === 'true' || (process.env.COOKIE_SECURE === undefined && process.env.NODE_ENV === 'production'),
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  COOKIE_SAMESITE: (process.env.COOKIE_SAMESITE as 'lax' | 'none' | 'strict') || 'lax',
}

if (isPlaceholderUrl || isPlaceholderKey) {
  if (env.NODE_ENV === 'production' && process.env.RENDER === 'true') {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_KEY environment variables must be set in production on Render')
  }
  console.warn('[env] WARNING: placeholder/missing SUPABASE configuration — images are stored on local disk (mock storage).')
}

if (!env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set')
}

if (!env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is not set')
}

const PLACEHOLDER_SECRETS = [
  'your-super-secret-jwt-key',
  'dev-only-secret-do-not-use-in-production',
  'SUPER_SECRET_JWT_KEY_THAT_MUST_BE_AT_LEAST_32_CHARACTERS_LONG_FOR_PRODUCTION',
]
const isWeakSecret = PLACEHOLDER_SECRETS.includes(env.JWT_SECRET) || env.JWT_SECRET.length < 32

if (isWeakSecret) {
  if (env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET is a placeholder or shorter than 32 chars. Generate one with: openssl rand -base64 48'
    )
  }
  console.warn('[env] WARNING: weak/placeholder JWT_SECRET — fine for local dev, fatal in production.')
}

if (env.NODE_ENV === 'production' && env.CORS_ORIGINS.includes('*')) {
  throw new Error('CORS_ORIGIN must list explicit origins in production; "*" with credentialed cookies lets any site call the API as the user')
}
