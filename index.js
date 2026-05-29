import { parseArgs } from 'node:util';
import { run } from './src/crawler.js';
import logger from './src/utils/logger.js';

const { values } = parseArgs({
  options: {
    query:    { type: 'string',  short: 'q' },
    location: { type: 'string',  short: 'l' },
    pages:    { type: 'string',  short: 'p', default: '3' },
  },
  strict: true,
});

if (!values.query || !values.location) {
  console.error('Usage: node index.js --query <terms> --location <city> [--pages <n>]');
  console.error('Example: node index.js --query "software engineer" --location "Austin TX" --pages 5');
  process.exit(1);
}

const options = {
  query: values.query,
  location: values.location,
  pages: Math.max(1, parseInt(values.pages, 10) || 3),
};

logger.info(`Starting crawl: "${options.query}" in "${options.location}" (${options.pages} pages)`);

try {
  await run(options);
} catch (err) {
  logger.error(`Crawl failed: ${err.message}`, { stack: err.stack });
  process.exit(1);
}
