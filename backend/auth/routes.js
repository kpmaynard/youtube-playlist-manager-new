
// backend/auth/routes.js
import express from 'express';
import passport from 'passport';

const router = express.Router();

// --- Auth Routes ---

router.get('/google', passport.authenticate('google'));

router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: 'http://localhost:5173/login' }),
  (req, res) => {
    res.redirect('http://localhost:5173');
  }
);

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
