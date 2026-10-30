
// backend/server.js
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import session from 'express-session';
import passport from 'passport';
import connectSqlite3 from 'connect-sqlite3';

// Local Modules
import './db/index.js'; // Initialize database connection and schema
import configurePassport from './auth/passport.js';
import authRoutes from './auth/routes.js';
import apiRoutes from './api/routes.js';

// --- Basic Setup ---
dotenv.config();
const app = express();
const port = process.env.PORT || 3001;

// --- Session Store ---
const SQLiteStore = connectSqlite3(session);

// --- Middleware ---
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (such as mobile apps, curl, or server-to-server)
    if (!origin) return callback(null, true);
    // Allow localhost, 127.0.0.1, and private LAN IP ranges (10.x, 192.168.x, 172.16-31.x) on any dev port
    const isAllowed = /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origin);
    if (isAllowed) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
}));
app.use(express.json());
app.use(session({
  store: new SQLiteStore({ db: 'db.sqlite', dir: '.' }),
  secret: process.env.SESSION_SECRET || 'a secret key',
  resave: false,
  saveUninitialized: false,
  rolling: true, // Reset expiry on every request so active users stay logged in
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000, secure: false, sameSite: 'lax' } // Session lasts 7 days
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
app.listen(port, '0.0.0.0', () => {
  console.log(`Server is listening on http://0.0.0.0:${port}`);
});
