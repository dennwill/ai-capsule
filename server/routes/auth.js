import { Router } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import requireAuth from '../middleware/auth.js';

const router = Router();

const clientUrl = (process.env.CLIENT_URL || '').replace(/\/$/, '');

// lax so the cookie still gets sent when github redirects the browser back to us
const baseCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
};

const failRedirect = `${clientUrl}/?error=auth_failed`;

router.get('/github', (req, res) => {
  if (!process.env.GITHUB_CLIENT_ID) {
    return res.status(500).json({ error: 'GitHub OAuth is not configured' });
  }

  const state = crypto.randomBytes(16).toString('hex');
  res.cookie('oauth_state', state, { ...baseCookie, maxAge: 10 * 60 * 1000 });

  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    scope: 'read:user',
    state,
    ...(process.env.GITHUB_CALLBACK_URL && { redirect_uri: process.env.GITHUB_CALLBACK_URL }),
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

router.get('/github/callback', async (req, res) => {
  const { code, state } = req.query;
  const savedState = req.cookies.oauth_state;
  res.clearCookie('oauth_state', baseCookie);

  if (!code || !state || state !== savedState) {
    return res.redirect(failRedirect);
  }

  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: process.env.GITHUB_CALLBACK_URL,
      }),
    });
    const { access_token } = await tokenRes.json();
    if (!access_token) {
      throw new Error('github did not return an access token');
    }

    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ai-capsule',
      },
    });
    if (!userRes.ok) {
      throw new Error(`github profile request failed with ${userRes.status}`);
    }
    const profile = await userRes.json();

    const token = jwt.sign(
      { id: String(profile.id), login: profile.login, avatar_url: profile.avatar_url },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.cookie('token', token, { ...baseCookie, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.redirect(`${clientUrl}/dashboard`);
  } catch (err) {
    console.error(err);
    res.redirect(failRedirect);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token', baseCookie);
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  const { id, login, avatar_url } = req.user;
  res.json({ id, login, avatar_url });
});

export default router;
