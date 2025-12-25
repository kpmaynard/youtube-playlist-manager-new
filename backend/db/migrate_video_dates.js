
// backend/db/migrate_video_dates.js
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Corrected path: db.sqlite is inside the backend directory
const DBSOURCE = path.join(__dirname, '../../backend/db.sqlite'); 

console.log(`Attempting to connect to database at: ${DBSOURCE}`);

const db = new sqlite3.Database(DBSOURCE, sqlite3.OPEN_READWRITE, (err) => {
  if (err) {
    console.error('Error connecting to database for migration:', err.message);
    if (err.code === 'SQLITE_CANTOPEN') {
        console.log('Database file not found, this is expected if the backend server has not run yet.');
    }
    // Do not throw here, let the script exit gracefully if DB is not found
    db.close(); // Ensure connection is closed
    return;
  }
  console.log('Connected to the SQLite database for migration.');

  db.serialize(() => {
    db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, tables) => {
        if (err) {
            console.error("Error listing tables:", err.message);
            db.close();
            return;
        }
        console.log("Tables found in database:", tables.map(t => t.name).join(', ') || 'None');

        const sql = `
          UPDATE videos
          SET local_created_at = published_at
          WHERE local_created_at IS NULL AND published_at IS NOT NULL
        `;
        db.run(sql, function(err) {
          if (err) {
            console.error("Error during video date migration:", err.message);
          } else {
            console.log(`Migrated ${this.changes} videos. local_created_at set to published_at for NULL entries.`);
          }
          db.close();
        });
    });
  });
});
