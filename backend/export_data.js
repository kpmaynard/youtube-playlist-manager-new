
// backend/export_data.js
import sqlite3 from 'sqlite3';
import fs from 'fs';

const DBSOURCE = "db.sqlite";

const db = new sqlite3.Database(DBSOURCE, (err) => {
  if (err) {
    console.error(err.message);
    throw err;
  }
  console.log('Connected to the SQLite database for export.');

  db.serialize(() => {
    const backup = {};
    db.all("SELECT * FROM playlists", [], (err, rows) => {
      if (err) {
        console.error("Error exporting playlists:", err.message);
        db.close();
        return;
      }
      backup.playlists = rows;

      db.all("SELECT * FROM videos", [], (err, rows) => {
        if (err) {
          console.error("Error exporting videos:", err.message);
          db.close();
          return;
        }
        backup.videos = rows;

        fs.writeFileSync('data_backup.json', JSON.stringify(backup, null, 2));
        console.log('Data exported successfully to data_backup.json');
        db.close();
      });
    });
  });
});
