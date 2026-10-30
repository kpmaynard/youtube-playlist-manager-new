
// backend/db/setup.js
import sqlite3 from 'sqlite3';

const DBSOURCE = "db.sqlite";

const db = new sqlite3.Database(DBSOURCE, (err) => {
  if (err) {
    console.error("Error opening database:", err.message);
    throw err;
  }
  console.log('Connected to the SQLite database for setup.');

  db.serialize(() => {
    const createUsersTable = `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        displayName TEXT,
        email TEXT UNIQUE,
        accessToken TEXT,
        refreshToken TEXT,
        expiry_date INTEGER
      )
    `;

    const createPlaylistsTable = `
      CREATE TABLE IF NOT EXISTS playlists (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        thumbnail_url TEXT,
        published_at TEXT,
        local_created_at TEXT DEFAULT (datetime('now')),
        last_accessed_at TEXT,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `;

    const createVideosTable = `
      CREATE TABLE IF NOT EXISTS videos (
        id TEXT PRIMARY KEY,
        playlist_id TEXT NOT NULL,
        title TEXT NOT NULL,
        thumbnail_url TEXT,
        position INTEGER,
        duration TEXT,
        video_id TEXT NOT NULL,
        published_at TEXT,
        local_created_at TEXT DEFAULT (datetime('now')),
        channel_title TEXT,
        FOREIGN KEY (playlist_id) REFERENCES playlists (id) ON DELETE CASCADE
      )
    `;

    const createBridgeResearchTable = `
      CREATE TABLE IF NOT EXISTS bridge_research (
        id TEXT PRIMARY KEY,
        title TEXT,
        grade_level INTEGER DEFAULT 14,
        summary_text TEXT,
        podcast_script TEXT,
        lab_json TEXT,
        youtube_link TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `;

    db.run(createUsersTable, (err) => {
      if (err) console.error("Error creating users table:", err.message);
      else console.log("Users table is ready.");
    });

    db.run(createPlaylistsTable, (err) => {
      if (err) console.error("Error creating playlists table:", err.message);
      else console.log("Playlists table is ready.");
    });

    db.run(createVideosTable, (err) => {
      if (err) console.error("Error creating videos table:", err.message);
      else console.log("Videos table is ready.");
    });

    db.run(createBridgeResearchTable, (err) => {
      if (err) console.error("Error creating bridge_research table:", err.message);
      else console.log("Bridge_research table is ready.");
    });

    db.close((err) => {
      if (err) console.error("Error closing database:", err.message);
      else console.log("Database setup complete. Connection closed.");
    });
  });
});
