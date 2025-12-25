
// backend/db/index.js
import sqlite3 from 'sqlite3';

const DBSOURCE = "db.sqlite";

const db = new sqlite3.Database(DBSOURCE, (err) => {
  if (err) {
    console.error(err.message);
    throw err;
  }
  console.log('Connected to the SQLite database.');

  db.serialize(() => {
    // Create users table
    const usersTableSql = `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        displayName TEXT,
        email TEXT UNIQUE,
        accessToken TEXT,
        refreshToken TEXT
      )
    `;
    db.run(usersTableSql, (err) => {
      if (err) console.error("Error creating users table:", err.message);
    });

    // Create playlists table
    const playlistsTableSql = `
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
    db.run(playlistsTableSql, (err) => {
      if (err) console.error("Error creating playlists table:", err.message);
    });

    // Create videos table
    const videosTableSql = `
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
    db.run(videosTableSql, (err) => {
      if (err) console.error("Error creating videos table:", err.message);
    });

    // Add columns if they don't exist (for users who already have a database)
    const alterPlaylists = [
        "ALTER TABLE playlists ADD COLUMN published_at TEXT",
        "ALTER TABLE playlists ADD COLUMN local_created_at TEXT DEFAULT (datetime('now'))",
        "ALTER TABLE playlists ADD COLUMN last_accessed_at TEXT"
    ];
    const alterVideos = [
        "ALTER TABLE videos ADD COLUMN published_at TEXT",
        "ALTER TABLE videos ADD COLUMN local_created_at TEXT DEFAULT (datetime('now'))",
        "ALTER TABLE videos ADD COLUMN channel_title TEXT"
    ];

    alterPlaylists.forEach(sql => {
        db.run(sql, (err) => {
            if (err && !err.message.includes("duplicate column name")) {
                console.error(`Error altering playlists table with SQL: "${sql}"`, err.message);
            }
        });
    });
    alterVideos.forEach(sql => {
        db.run(sql, (err) => {
            if (err && !err.message.includes("duplicate column name")) {
                console.error(`Error altering videos table with SQL: "${sql}"`, err.message);
            }
        });
    });

    console.log("Database schema initialization complete.");
  });
});

export default db;
