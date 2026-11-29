/**
 * Generates schema.sql from worker/schema.js, the single source of truth.
 *
 *   npm run schema          rewrite schema.sql
 *   npm run schema:check    fail if schema.sql is out of date (used by build)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderSchemaSql } from '../worker/schema.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, 'schema.sql');
const expected = renderSchemaSql();

if (process.argv.includes('--check')) {
  const current = existsSync(target) ? readFileSync(target, 'utf8') : '';
  if (current !== expected) {
    console.error(
      'schema.sql is out of date with worker/schema.js. Run `npm run schema` and commit the result.',
    );
    process.exit(1);
  }
  console.log('schema.sql matches worker/schema.js');
} else {
  writeFileSync(target, expected);
  console.log(`Wrote ${target} from worker/schema.js`);
}
