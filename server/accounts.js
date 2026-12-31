import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { DurableObject } from 'cloudflare:workers';
import { mailReady } from './config.js';

// Generated from the Better Auth schema. Add new statements at the end, never edit old ones.
const TABLES = [
  'create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" integer not null, "image" text, "createdAt" date not null, "updatedAt" date not null)',
  'create table "session" ("id" text not null primary key, "expiresAt" date not null, "token" text not null unique, "createdAt" date not null, "updatedAt" date not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade)',
  'create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" date, "refreshTokenExpiresAt" date, "scope" text, "password" text, "createdAt" date not null, "updatedAt" date not null)',
  'create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" date not null, "createdAt" date not null, "updatedAt" date not null)',
  'create table "rateLimit" ("id" text not null primary key, "key" text not null unique, "count" integer not null, "lastRequest" bigint not null)',
  'create index "session_userId_idx" on "session" ("userId")',
  'create index "account_userId_idx" on "account" ("userId")',
  'create index "verification_identifier_idx" on "verification" ("identifier")',
];

// Better Auth speaks D1. This gives it the same interface over this object's own SQLite storage.
function asD1(sql) {
  const statement = (query, values = []) => ({
    bind: (...v) => statement(query, v),
    all: async () => {
      const results = sql.exec(query, ...values).toArray();
      const changes = /^\s*(insert|update|delete)/i.test(query) ? sql.exec('select changes() as n').one().n : 0;
      return { success: true, results, meta: { changes } };
    },
  });
  return { prepare: (q) => statement(q), batch: (list) => Promise.all(list.map((s) => s.all())), exec: async (q) => { sql.exec(q); } };
}

// One object holds every sign-in. Running here (not in the Worker) gives password hashing enough CPU time on every plan.
export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.byOrigin = new Map();
    const { kv, sql } = ctx.storage;
    ctx.storage.transactionSync(() => {
      const done = kv.get('tables') || 0;
      for (const t of TABLES.slice(done)) sql.exec(t);
      if (done < TABLES.length) kv.put('tables', TABLES.length);
    });
  }

  async mail(to, subject, text) { await this.env.EMAIL.send({ from: this.env.EMAIL_FROM, to, subject, text }); }

  auth(origin) {
    if (this.byOrigin.has(origin)) return this.byOrigin.get(origin);
    const mail = mailReady(this.env);
    const send = (subject, lead) => async ({ user, url }) => this.ctx.waitUntil(
      this.mail(user.email, subject, `Hello ${user.name},\n\n${lead}\n\n${url}\n\nThis link works for one hour. If this was not you, you can ignore this email.\n\nMoneyscape`)
        .catch((e) => console.error(JSON.stringify({ mail: subject, error: e?.code || e?.message }))));
    const auth = betterAuth({
      appName: 'Moneyscape', baseURL: origin, basePath: '/api/auth', secret: this.env.AUTH_SECRET, trustedOrigins: [origin],
      database: asD1(this.ctx.storage.sql),
      emailAndPassword: {
        enabled: true, minPasswordLength: 10, maxPasswordLength: 128, requireEmailVerification: mail, revokeSessionsOnPasswordReset: true,
        ...(mail && { sendResetPassword: send('Choose a new password', 'Open this link to choose a new password:') }),
      },
      emailVerification: { sendOnSignUp: mail, sendOnSignIn: mail, autoSignInAfterVerification: true, ...(mail && { sendVerificationEmail: send('Confirm your email', 'Open this link to confirm your email address:') }) },
      session: { expiresIn: 14 * 86400, disableSessionRefresh: true },
      user: { deleteUser: { enabled: true, beforeDelete: async (user) => {
        if (!await this.env.PERSON.getByName(user.id).wipe()) throw new APIError('SERVICE_UNAVAILABLE', { message: 'We could not disconnect your bank just now, so nothing was deleted. Please try again soon.' });
      } } },
      rateLimit: {
        enabled: true, storage: 'database', window: 60, max: 60,
        customRules: { '/sign-in/email': { window: 300, max: 8 }, '/sign-up/email': { window: 3600, max: 10 }, '/request-password-reset': { window: 3600, max: 5 }, '/change-password': { window: 300, max: 5 }, '/delete-user': { window: 300, max: 5 } },
      },
      advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] }, useSecureCookies: origin.startsWith('https:') },
      telemetry: { enabled: false },
    });
    if (this.byOrigin.size > 20) this.byOrigin.clear();
    this.byOrigin.set(origin, auth);
    return auth;
  }

  async fetch(request) {
    const res = await this.auth(new URL(request.url).origin).handler(request);
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', 'no-store');
    return out;
  }

  async whoami(cookie, origin) {
    const s = await this.auth(origin).api.getSession({ headers: new Headers({ cookie }) });
    return s && { id: s.user.id, name: s.user.name, email: s.user.email, emailVerified: Boolean(s.user.emailVerified) };
  }
}
