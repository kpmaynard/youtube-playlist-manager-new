
// backend/auth/routes.js
import express from 'express';
import passport from 'passport';
import db from '../db/index.js';

const router = express.Router();

// --- Auth Routes ---

// Check if a local user exists in the database for LAN access
router.get('/local-user', (req, res) => {
  db.get("SELECT id, displayName, email FROM users ORDER BY rowid ASC LIMIT 1", [], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!user) {
      return res.json({ available: false });
    }
    res.json({ available: true, user });
  });
});

// One-click login for local network devices to access the existing database
router.post('/local-login', (req, res) => {
  const query = req.body?.userId 
    ? "SELECT * FROM users WHERE id = ?" 
    : "SELECT * FROM users ORDER BY rowid ASC LIMIT 1";
  const params = req.body?.userId ? [req.body.userId] : [];

  db.get(query, params, (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!user) {
      return res.status(404).json({ error: 'No user found in local database.' });
    }
    req.login(user, (loginErr) => {
      if (loginErr) {
        return res.status(500).json({ error: loginErr.message });
      }
      req.session.save((saveErr) => {
        if (saveErr) {
          return res.status(500).json({ error: saveErr.message });
        }
        res.json({ message: 'Logged in successfully', user: { id: user.id, displayName: user.displayName, email: user.email } });
      });
    });
  });
});

router.get('/google', (req, res, next) => {
    const referer = req.headers.referer;
    if (referer) {
      try {
        const url = new URL(referer);
        req.session.returnOrigin = url.origin;
      } catch (e) {}
    }
    passport.authenticate('google', {
      accessType: 'offline',
      prompt: 'consent', // Forces Google to always return a refresh token, even for returning users
    })(req, res, next);
});

router.get('/google/callback', (req, res, next) => {
  const returnOrigin = req.session?.returnOrigin || 'http://localhost:5174';
  passport.authenticate('google', { failureRedirect: `${returnOrigin}/login` })(req, res, () => {
    // Explicitly save the session to the store BEFORE redirecting.
    req.session.save((err) => {
      if (err) {
        console.error('Session save error:', err);
        return res.redirect(`${returnOrigin}/login`);
      }
      res.redirect(returnOrigin);
    });
  });
});

// --- API Routes for Auth status ---

const ensureAuth = (req, res, next) => {
    if (req.isAuthenticated()) {
      return next();
    }
    res.status(401).json({ error: 'User not authenticated' });
};

router.get('/me', ensureAuth, (req, res) => {
    res.json(req.user);
});

router.post('/logout', (req, res, next) => {
    req.logout(err => {
        if (err) { return next(err); }
        res.status(200).json({ message: 'Logged out successfully' });
    });
});

export default router;
