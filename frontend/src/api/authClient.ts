/**
 * BetterAuth React Client
 * Connects frontend session checks/revocation to /api/better-auth using JS-memory Bearer tokens.
 */
import { createAuthClient } from "better-auth/react";
import { getAuthToken } from "@/src/api/client";

export const authClient = createAuthClient({
  baseURL: typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
  basePath: "/api/better-auth",
  fetchOptions: {
    auth: {
      type: "Bearer",
      token: () => getAuthToken() || undefined,
    },
  },
});
