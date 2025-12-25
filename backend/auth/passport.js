
// backend/auth/passport.js
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import db from '../db/index.js';

export default function(passport) {
    passport.serializeUser((user, done) => {
        done(null, user.id);
    });

    passport.deserializeUser((id, done) => {
        db.get("SELECT * FROM users WHERE id = ?", [id], (err, user) => {
            done(err, user);
        });
    });

    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "http://localhost:3001/auth/google/callback",
        scope: ['profile', 'email', 'https://www.googleapis.com/auth/youtube']
    },
    (accessToken, refreshToken, profile, done) => {
        db.get("SELECT * FROM users WHERE id = ?", [profile.id], (err, user) => {
            if (err) { return done(err); }
            if (user) {
                db.run("UPDATE users SET accessToken = ?, refreshToken = ? WHERE id = ?", [accessToken, refreshToken, profile.id], (updateErr) => {
                    if (updateErr) return done(updateErr);
                    db.get("SELECT * FROM users WHERE id = ?", [profile.id], (err, updatedUser) => {
                        done(err, updatedUser);
                    });
                });
            } else {
                db.run("INSERT INTO users (id, displayName, email, accessToken, refreshToken) VALUES (?, ?, ?, ?, ?)", 
                [profile.id, profile.displayName, profile.emails[0].value, accessToken, refreshToken], 
                (insertErr) => {
                    if (insertErr) { return done(insertErr); }
                    const newUser = { id: profile.id, displayName: profile.displayName, email: profile.emails[0].value, accessToken, refreshToken };
                    return done(null, newUser);
                });
            }
        });
    }));
}
