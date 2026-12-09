import Database from 'better-sqlite3';
import path from 'node:path';

export const db = new Database(process.env.DATABASE_PATH || path.join(process.cwd(), 'lost-found.db'));
db.pragma('journal_mode = WAL');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'student', email_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS lost_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, item_name TEXT NOT NULL, category TEXT NOT NULL,
      description TEXT NOT NULL, brand TEXT, colour TEXT, distinctive_characteristics TEXT, lost_date TEXT NOT NULL,
      lost_time TEXT, location TEXT NOT NULL, latitude REAL, longitude REAL, additional_details TEXT,
      status TEXT NOT NULL DEFAULT 'open', image_url TEXT, embedding TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS found_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, item_name TEXT NOT NULL, category TEXT NOT NULL,
      description TEXT NOT NULL, brand TEXT, colour TEXT, distinctive_characteristics TEXT, found_date TEXT NOT NULL,
      found_time TEXT, location TEXT NOT NULL, latitude REAL, longitude REAL, additional_details TEXT,
      status TEXT NOT NULL DEFAULT 'available', image_url TEXT, embedding TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT, lost_item_id INTEGER NOT NULL, found_item_id INTEGER NOT NULL,
      confidence REAL NOT NULL, image_score REAL, description_score REAL, location_score REAL,
      time_score REAL, category_score REAL, explanation TEXT, status TEXT NOT NULL DEFAULT 'potential',
      model_estimate INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(lost_item_id, found_item_id), FOREIGN KEY(lost_item_id) REFERENCES lost_items(id), FOREIGN KEY(found_item_id) REFERENCES found_items(id)
    );
    CREATE TABLE IF NOT EXISTS verification_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, claim_id INTEGER NOT NULL, question TEXT NOT NULL,
      protected_answer_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS verification_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT, claim_id INTEGER NOT NULL, question_id INTEGER NOT NULL,
      answer TEXT NOT NULL, score REAL NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'match', read INTEGER NOT NULL DEFAULT 0,
      link TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS recovery_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT, match_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', handover_location TEXT, handover_at TEXT, notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(match_id) REFERENCES matches(id), FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS agent_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT, agent_name TEXT NOT NULL, report_type TEXT,
      report_id INTEGER, action TEXT NOT NULL, status TEXT NOT NULL, result TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id INTEGER, action TEXT NOT NULL,
      entity_type TEXT, entity_id INTEGER, metadata TEXT, ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  db.prepare("INSERT OR IGNORE INTO users(id,name,email,password_hash,role) VALUES (1,'Public Reporter','public@lostfound.local','','student')").run();
}
