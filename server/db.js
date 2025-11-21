const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');

const dbPath = path.join(__dirname, 'data.sqlite');
const db = new sqlite3.Database(dbPath);

function initDb({ adminUser = 'admin', adminPass = 'admin123' } = {}) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('PRAGMA foreign_keys = ON');

      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS projects (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          category TEXT NOT NULL CHECK (category IN ('pkl','personal','sekolah')),
          github_url TEXT,
          demo_url TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS project_images (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          project_id INTEGER NOT NULL,
          file_path TEXT NOT NULL,
          alt TEXT DEFAULT '',
          FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
        )
      `, async (err) => {
        if (err) return reject(err);

        db.get('SELECT COUNT(*) as cnt FROM users', async (e, row) => {
          if (e) return reject(e);
          if (row.cnt === 0) {
            try {
              const hash = await bcrypt.hash(adminPass, 10);
              db.run(
                'INSERT INTO users (username, password_hash) VALUES (?, ?)',
                [adminUser, hash],
                (err2) => {
                  if (err2) return reject(err2);
                  console.log(`Admin default dibuat -> username: ${adminUser} | password: ${adminPass}`);
                  resolve();
                }
              );
            } catch (hashErr) {
              reject(hashErr);
            }
          } else {
            resolve();
          }
        });
      });
    });
  });
}

module.exports = { db, initDb };