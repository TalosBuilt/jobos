import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function saveResults(jobs, baseDir = 'data') {
  await mkdir(baseDir, { recursive: true });

  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const ts = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    + `_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

  const filename = `results_${ts}.json`;
  const filepath = join(baseDir, filename);
  await writeFile(filepath, JSON.stringify(jobs, null, 2), 'utf-8');
  return filepath;
}
