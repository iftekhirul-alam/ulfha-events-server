import { createRemoteJWKSet, jwtVerify } from "jose";

let cachedJwksUrl = null;
let cachedJwks = null;

function getJwks() {
  const rawOrigin =
    process.env.AUTH_JWKS_ORIGIN ||
    process.env.CLIENT_URL ||
    "http://localhost:3000";
  const clientUrl = rawOrigin
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  const jwksUrl = `${clientUrl}/api/auth/jwks`;

  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwksUrl = jwksUrl;
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  }

  return cachedJwks;
}

/**
 * Verifies a Better Auth Bearer JWT using the client app's JWKS endpoint.
 */
export async function verifyAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication required" });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ message: "Authentication token missing" });
  }

  try {
    const { payload } = await jwtVerify(token, getJwks());
    const userId = payload.sub || payload.id || "";
    if (!userId) {
      return res.status(401).json({ message: "Invalid token payload" });
    }

    req.user = {
      id: String(userId),
      email: payload.email ? String(payload.email) : "",
      name: payload.name ? String(payload.name) : "",
    };
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired authentication token",
      detail: error.message,
    });
  }
}
