/**
 * Authentication routes.
 *
 * POST   /api/auth/token — authenticates a user and sets the JWT cookie.
 * DELETE /api/auth/token — clears the JWT cookie.
 */
import { Router } from 'express';
import { login } from '../services/auth.js';
import { validateLogin } from '../validation.js';
import { toUserDto, uri } from './dto.js';
import * as users from "../data/users.js";
import { clearTokenCookie, requireAuth, setTokenCookie } from "../middleware/auth.js";
import { Unauthorized } from "../middleware/errors.js";

/** Router for `/api/auth`. Public: no login needed. */
export const router = Router();

/**
 * POST /api/auth/token
 *
 * Authenticates a user and stores a signed JWT in an HttpOnly cookie.
 * The token is not in the body: scripts in the browser never see it.
 *
 * @body    `{ username, password }` — login credentials.
 * @returns `200` with `{ user }` and a `Set-Cookie: jwt=...` header on success.
 * @throws  `400 Bad Request`   — missing or invalid fields.
 * @throws  `401 Unauthorized`  — wrong username or password.
 */
router.post('/token', async (req, res, next) => {
  try {
    const input = validateLogin(req.body);
    const { uconst, token } = await login(input);
    setTokenCookie(res, token);
    res.status(200).json({ user: uri.user(uconst) });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/auth/token
 *
 * Clears the token cookie. Public and idempotent: logging out without being
 * logged in also succeeds. The JWT itself stays valid until it expires;
 * the server keeps no state, so it cannot revoke it.
 *
 * @returns `204` with a `Set-Cookie` header that expires the cookie.
 */
router.delete('/token', (_req, res) => {
  clearTokenCookie(res);
  res.status(204).end();
});

/**
 * GET /api/auth/me
 *
 * Returns the profile of the logged-in user, so the client can tell
 * whether it is logged in (the HttpOnly cookie is unreadable to scripts).
 *
 * @returns `200` with a `UserDto`.
 * @throws  `401 Unauthorized` — no valid token, or the user no longer exists.
 */
router.get("/me", requireAuth, async (_req, res, next) => {
  try {
    const user = await users.get(res.locals.auth!.uconst);
    if (!user) throw new Unauthorized("User no longer exists");
    res.json(toUserDto(user));
  } catch (err) {
    next(err);
  }
});