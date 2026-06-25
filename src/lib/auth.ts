import { createHash, randomBytes } from 'node:crypto'

import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'
import { tanstackStartCookies } from 'better-auth/tanstack-start'

import { db } from '#/db'
import * as schema from '#/db/schema'

// SPA prerender executes server code during build, including auth setup.
// We still prefer explicit auth secrets from env, but derive a deterministic
// local fallback so offline/SPA builds do not fail in development.
const derivedSecret = process.env.DATABASE_URL
  ? createHash('sha256').update(process.env.DATABASE_URL).digest('hex')
  : undefined

const secret =
  process.env.BETTER_AUTH_SECRET ??
  process.env.AUTH_SECRET ??
  derivedSecret ??
  randomBytes(32).toString('hex')

export const auth = betterAuth({
  secret,
  baseURL: process.env.BETTER_AUTH_URL ?? process.env.AUTH_URL,
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
  }),
  emailAndPassword: {
    enabled: true,
  },
  plugins: [tanstackStartCookies()],
})
