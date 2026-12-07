/**
 * BetterAuth Configuration & MongoDB Session Bridge
 * Connects BetterAuth directly to Mongoose's live MongoDB client using bearer token sessions
 * while keeping all college portal roles, Short IDs, and Super Admin RBAC checks intact.
 */
import type { IncomingHttpHeaders } from "node:http";
import mongoose from "mongoose";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { fromNodeHeaders } from "better-auth/node";
import { bearer } from "better-auth/plugins";
import type { UserRole } from "../../frontend/src/types/cms";
import { getAuthSecret, hashPassword, verifyPassword } from "../utils/crypto";

type MongoAdapterDb = Parameters<typeof mongodbAdapter>[0];

function getBetterAuthDb(): MongoAdapterDb {
  const client = mongoose.connection.getClient();
  const dbName =
    mongoose.connection.name || process.env.MONGODB_DB_NAME?.trim() || "college_cms";
  return client.db(dbName) as unknown as MongoAdapterDb;
}

function createBetterAuthInstance() {
  const db = getBetterAuthDb();
  const trustedOrigins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    process.env.APP_URL,
  ].filter(Boolean) as string[];

  return betterAuth({
    database: mongodbAdapter(db, {
      // Embedded standalone MongoDB does not run as a replica set
      transaction: false,
    }),
    secret: getAuthSecret(),
    baseURL: process.env.APP_URL?.trim() || "http://localhost:3000",
    basePath: "/api/better-auth",
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      password: {
        hash: async (password) => hashPassword(password),
        verify: async ({ hash, password }) => verifyPassword(password, hash),
      },
    },
    user: {
      additionalFields: {
        cmsId: {
          type: "string",
          required: false,
          input: false,
        },
        cmsRole: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    plugins: [bearer()],
    advanced: {
      defaultCookieAttributes: {
        sameSite: "none",
        secure: true,
        httpOnly: true,
        partitioned: true,
      },
    },
  });
}

type BetterAuthInstance = ReturnType<typeof createBetterAuthInstance>;
let authInstance: BetterAuthInstance | null = null;

export function getBetterAuth(): BetterAuthInstance {
  if (!authInstance) {
    authInstance = createBetterAuthInstance();
  }
  return authInstance;
}

export function resetBetterAuthInstance(): void {
  authInstance = null;
}

function buildSyntheticEmail(cmsRole: UserRole, cmsId: string): string {
  const safeId = cmsId.replace(/[^a-zA-Z0-9._-]/g, "_").toLowerCase();
  return `${cmsRole}.${safeId}@cms.portal.local`;
}

async function ensureBetterAuthUser(params: {
  cmsId: string;
  cmsRole: UserRole;
  email?: string;
  name: string;
  passwordHash: string;
}) {
  const auth = getBetterAuth();
  const ctx = await auth.$context;
  const cleanEmail = params.email?.trim().toLowerCase();
  const preferredEmail =
    cleanEmail && cleanEmail.includes("@")
      ? cleanEmail
      : buildSyntheticEmail(params.cmsRole, params.cmsId);

  // Locate existing BetterAuth user by email or fall back to synthetic role+id email if email collides across roles
  let resolvedEmail = preferredEmail;
  const existingByEmail = await ctx.internalAdapter.findUserByEmail(preferredEmail, {
    includeAccounts: true,
  });

  if (existingByEmail) {
    const existingCmsId = (existingByEmail.user as Record<string, unknown>).cmsId;
    const existingCmsRole = (existingByEmail.user as Record<string, unknown>).cmsRole;

    if (
      (!existingCmsId || existingCmsId === params.cmsId) &&
      (!existingCmsRole || existingCmsRole === params.cmsRole)
    ) {
      await ctx.internalAdapter.updateUser(existingByEmail.user.id, {
        name: params.name,
        cmsId: params.cmsId,
        cmsRole: params.cmsRole,
      });

      const credAccount = existingByEmail.accounts.find((a) => a.providerId === "credential");
      if (credAccount) {
        if (credAccount.password !== params.passwordHash) {
          await ctx.internalAdapter.updateAccount(credAccount.id, {
            password: params.passwordHash,
          });
        }
      } else {
        await ctx.internalAdapter.createAccount({
          userId: existingByEmail.user.id,
          accountId: existingByEmail.user.id,
          providerId: "credential",
          password: params.passwordHash,
        });
      }

      return existingByEmail.user;
    }

    resolvedEmail = buildSyntheticEmail(params.cmsRole, params.cmsId);
    const existingSynthetic = await ctx.internalAdapter.findUserByEmail(resolvedEmail, {
      includeAccounts: true,
    });
    if (existingSynthetic) {
      await ctx.internalAdapter.updateUser(existingSynthetic.user.id, {
        name: params.name,
        cmsId: params.cmsId,
        cmsRole: params.cmsRole,
      });
      const credAccount = existingSynthetic.accounts.find((a) => a.providerId === "credential");
      if (credAccount && credAccount.password !== params.passwordHash) {
        await ctx.internalAdapter.updateAccount(credAccount.id, {
          password: params.passwordHash,
        });
      }
      return existingSynthetic.user;
    }
  }

  const createdUser = await ctx.internalAdapter.createUser(
    {
      email: resolvedEmail,
      name: params.name,
      emailVerified: true,
      cmsId: params.cmsId,
      cmsRole: params.cmsRole,
    },
    { method: "email-password" }
  );

  await ctx.internalAdapter.createAccount({
    userId: createdUser.id,
    accountId: createdUser.id,
    providerId: "credential",
    password: params.passwordHash,
  });

  return createdUser;
}

export async function issueBetterAuthSession(params: {
  cmsId: string;
  cmsRole: UserRole;
  email?: string;
  name: string;
  passwordHash: string;
  ttlMs: number;
}): Promise<{ sessionToken: string; expiresAt: Date }> {
  const auth = getBetterAuth();
  const ctx = await auth.$context;
  const baUser = await ensureBetterAuthUser(params);
  const expiresAt = new Date(Date.now() + params.ttlMs);

  const session = await ctx.internalAdapter.createSession(
    baUser.id,
    false,
    { expiresAt },
    true
  );

  return {
    sessionToken: session.token,
    expiresAt: session.expiresAt,
  };
}

export async function syncBetterAuthPassword(params: {
  cmsId: string;
  cmsRole: UserRole;
  email?: string;
  name: string;
  passwordHash: string;
}): Promise<void> {
  await ensureBetterAuthUser(params);
}

export async function resolveBetterAuthSession(
  nodeHeaders: IncomingHttpHeaders,
  bearerToken?: string
): Promise<{
  cmsId: string;
  cmsRole: UserRole;
  token: string;
  expiresAt: Date;
} | null> {
  const auth = getBetterAuth();
  try {
    const webHeaders = fromNodeHeaders(nodeHeaders);
    const res = await auth.api.getSession({ headers: webHeaders });
    if (res?.session && res?.user) {
      const userObj = res.user as Record<string, unknown>;
      const cmsId = String(userObj.cmsId || "");
      const cmsRole = userObj.cmsRole as UserRole | undefined;
      if (cmsId && (cmsRole === "admin" || cmsRole === "teacher" || cmsRole === "student")) {
        return {
          cmsId,
          cmsRole,
          token: res.session.token,
          expiresAt: new Date(res.session.expiresAt),
        };
      }
    }
  } catch {
    // Fall through to direct adapter lookup below if header conversion was partial
  }

  if (!bearerToken) return null;
  try {
    const ctx = await auth.$context;
    const rawToken = bearerToken.includes(".") ? bearerToken.split(".")[0] : bearerToken;
    const found = await ctx.internalAdapter.findSession(rawToken);
    if (!found || !found.session || !found.user) return null;
    if (new Date(found.session.expiresAt).getTime() <= Date.now()) {
      await ctx.internalAdapter.deleteSession(found.session.token).catch(() => {});
      return null;
    }
    const userObj = found.user as Record<string, unknown>;
    const cmsId = String(userObj.cmsId || "");
    const cmsRole = userObj.cmsRole as UserRole | undefined;
    if (!cmsId || (cmsRole !== "admin" && cmsRole !== "teacher" && cmsRole !== "student")) {
      return null;
    }
    return {
      cmsId,
      cmsRole,
      token: found.session.token,
      expiresAt: new Date(found.session.expiresAt),
    };
  } catch {
    return null;
  }
}

export async function revokeBetterAuthSession(token: string): Promise<void> {
  if (!token) return;
  try {
    const auth = getBetterAuth();
    const ctx = await auth.$context;
    const rawToken = token.includes(".") ? token.split(".")[0] : token;
    await ctx.internalAdapter.deleteSession(rawToken);
  } catch {
    // Ignore cleanup errors for expired or unknown sessions
  }
}
