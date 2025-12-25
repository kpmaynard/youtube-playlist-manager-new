
// backend/server.js
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import session from 'express-session';
import passport from 'passport';

// Local Modules
import './db/index.js'; // Initialize database connection and schema
import configurePassport from './auth/passport.js';
import authRoutes from './auth/routes.js';
import apiRoutes from './api/routes.js';

// --- Basic Setup ---
dotenv.config();
const app = express();
const port = process.env.PORT || 3001;

// --- Middleware ---
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'a secret key',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000, secure: false } // Session lasts 24 hours
}));

// --- Passport Setup ---
app.use(passport.initialize());
app.use(passport.session());
configurePassport(passport);

// --- Routes ---
app.use('/auth', authRoutes);
app.use('/api', apiRoutes);

app.get('/', (req, res) => {
    res.send('Backend server is running.');
});

// --- Server Start ---
app.listen(port, () => {
  console.log(`Server is listening on port ${port}`);
});
