
// backend/backup.js
import sqlite3 from 'sqlite3';
import fs from 'fs';
import path from 'path';

const DBSOURCE = path.join(process.cwd(), 'db.sqlite');
const BACKUP_FILE = path.join(process.cwd(), '../data_backup.json');

console.log(`Backing up database from: ${DBSOURCE}`);
console.log(`Saving backup to: ${BACKUP_FILE}`);

const db = new sqlite3.Database(DBSOURCE, (err) => {
  if (err) {
    console.error("Error opening database for backup:", err.message);
    throw err;
  }
  console.log('Connected to the SQLite database for backup.');

  db.serialize(() => {
    const backup = {};
    db.all("SELECT * FROM playlists", [], (err, rows) => {
      if (err) {
        console.error("Error exporting playlists:", err.message);
        db.close();
        return;
      }
      backup.playlists = rows;
      console.log(`Backed up ${rows.length} playlists.`);

      db.all("SELECT * FROM videos", [], (err, rows) => {
        if (err) {
          console.error("Error exporting videos:", err.message);
          db.close();
          return;
        }
        backup.videos = rows;
        console.log(`Backed up ${rows.length} videos.`);

        fs.writeFileSync(BACKUP_FILE, JSON.stringify(backup, null, 2));
        console.log('Data exported successfully!');
        db.close();
      });
    });
  });
});
