
// backend/import.js
import sqlite3 from 'sqlite3';
import fs from 'fs';
import path from 'path';

const DBSOURCE = path.join(process.cwd(), 'db.sqlite');
const BACKUP_FILE = path.join(process.cwd(), '../data_backup.json');

console.log(`Importing data from: ${BACKUP_FILE}`);
console.log(`Restoring database to: ${DBSOURCE}`);

const db = new sqlite3.Database(DBSOURCE, (err) => {
  if (err) {
    console.error("Error opening database for import:", err.message);
    throw err;
  }
  console.log('Connected to the SQLite database for import.');

  const backupData = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf8'));

  db.serialize(() => {
    const playlistSql = `INSERT INTO playlists (id, user_id, title, description, thumbnail_url, published_at, local_created_at, last_accessed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    backupData.playlists.forEach(p => {
        db.run(playlistSql, [p.id, p.user_id, p.title, p.description, p.thumbnail_url, p.published_at, p.local_created_at, p.last_accessed_at]);
    });
    console.log(`Imported ${backupData.playlists.length} playlists.`);

    const videoSql = `INSERT INTO videos (id, playlist_id, title, thumbnail_url, position, duration, video_id, published_at, local_created_at, channel_title) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    backupData.videos.forEach(v => {
        db.run(videoSql, [v.id, v.playlist_id, v.title, v.thumbnail_url, v.position, v.duration, v.video_id, v.published_at, v.local_created_at, v.channel_title]);
    });
    console.log(`Imported ${backupData.videos.length} videos.`);

    db.close((err) => {
      if (err) console.error("Error closing database:", err.message);
      else console.log("Data import complete. Connection closed.");
    });
  });
});
