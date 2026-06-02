import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

const DB_PATH = join(process.cwd(), 'jobos.db');

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS jobs (
    id                  TEXT PRIMARY KEY,
    crawled_at          TEXT,
    url                 TEXT,
    title               TEXT,
    company             TEXT,
    location            TEXT,
    posted              TEXT,
    work_arrangement    TEXT,
    job_type            TEXT,
    salary_raw          TEXT,
    salary_min          REAL,
    salary_max          REAL,
    salary_period       TEXT,
    description         TEXT,
    benefits            TEXT,
    company_rating      REAL,
    company_reviews     INTEGER,
    visa_status         TEXT,
    visa_signals        TEXT,
    cap_exempt_signals  TEXT
  )
`;

function openDb() {
  const db = new DatabaseSync(DB_PATH);
  db.exec(CREATE_TABLE);
  // Migration: add cap_exempt_signals to existing tables
  try { db.exec('ALTER TABLE jobs ADD COLUMN cap_exempt_signals TEXT'); } catch (_) {}
  return db;
}

export function upsertJobs(jobs) {
  const db = openDb();

  const insert = db.prepare(`
    INSERT OR REPLACE INTO jobs (
      id, crawled_at, url, title, company, location, posted,
      work_arrangement, job_type, salary_raw, salary_min, salary_max,
      salary_period, description, benefits, company_rating,
      company_reviews, visa_status, visa_signals, cap_exempt_signals
    ) VALUES (
      $id, $crawled_at, $url, $title, $company, $location, $posted,
      $work_arrangement, $job_type, $salary_raw, $salary_min, $salary_max,
      $salary_period, $description, $benefits, $company_rating,
      $company_reviews, $visa_status, $visa_signals, $cap_exempt_signals
    )
  `);

  db.exec('BEGIN');
  try {
    for (const j of jobs) {
      insert.run({
        id: j.id,
        crawled_at: j.crawled_at,
        url: j.url,
        title: j.title ?? null,
        company: j.company ?? null,
        location: j.location ?? null,
        posted: j.posted ?? null,
        work_arrangement: j.work_arrangement ?? 'not_specified',
        job_type: JSON.stringify(j.job_type ?? []),
        salary_raw: j.salary?.raw ?? null,
        salary_min: j.salary?.min ?? null,
        salary_max: j.salary?.max ?? null,
        salary_period: j.salary?.period ?? null,
        description: j.description ?? null,
        benefits: JSON.stringify(j.benefits ?? []),
        company_rating: j.company_rating ?? null,
        company_reviews: j.company_reviews ?? null,
        visa_status: j.visa_sponsorship?.status ?? 'not_mentioned',
        visa_signals: JSON.stringify(
          j.visa_sponsorship?.status === 'cap_exempt' ? [] : (j.visa_sponsorship?.signals ?? [])
        ),
        cap_exempt_signals: JSON.stringify(
          j.visa_sponsorship?.status === 'cap_exempt' ? (j.visa_sponsorship?.signals ?? []) : []
        ),
      });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  db.close();
  return jobs.length;
}

export function getAllJobs() {
  const db = openDb();
  const rows = db.prepare('SELECT * FROM jobs ORDER BY crawled_at DESC').all();
  db.close();
  return rows.map(r => ({
    ...r,
    job_type: JSON.parse(r.job_type ?? '[]'),
    benefits: JSON.parse(r.benefits ?? '[]'),
    visa_signals: JSON.parse(r.visa_signals ?? '[]'),
    cap_exempt_signals: JSON.parse(r.cap_exempt_signals ?? '[]'),
  }));
}
