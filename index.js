import { parseArgs } from 'node:util';
import { run } from './src/crawler.js';
import logger from './src/utils/logger.js';

const { values } = parseArgs({
  options: {
    query:    { type: 'string',  short: 'q', multiple: true },
    location: { type: 'string',  short: 'l' },
    pages:    { type: 'string',  short: 'p', default: '3' },
  },
  strict: true,
});

const queries = values.query ?? [];

if (!queries.length || !values.location) {
  console.error('Usage: node index.js -q <terms> [-q <terms> ...] -l <city> [-p <pages>]');
  console.error('Example: node index.js -q "software engineer" -q "teacher" -l "Austin TX" -p 2');
  process.exit(1);
}

const options = {
  queries,
  location: values.location,
  pages: Math.max(1, parseInt(values.pages, 10) || 3),
};

logger.info(`Starting crawl: [${queries.join(', ')}] in "${options.location}" (${options.pages} pages each)`);

try {
  await run(options);
} catch (err) {
  logger.error(`Crawl failed: ${err.message}`, { stack: err.stack });
  process.exit(1);
}
