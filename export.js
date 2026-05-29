import { mkdir, writeFile } from 'node:fs/promises';
import { getAllJobs } from './src/db.js';

await mkdir('docs', { recursive: true });

const jobs = getAllJobs();
const payload = {
  exported_at: new Date().toISOString(),
  total: jobs.length,
  jobs,
};

await writeFile('docs/data.json', JSON.stringify(payload, null, 2), 'utf-8');
console.log(`Exported ${jobs.length} jobs → docs/data.json`);
