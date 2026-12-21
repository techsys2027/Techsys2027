import { initDatabase, closeDatabase } from './index.js';

const forceSeed = process.argv.includes('--seed');

initDatabase({ forceSeed })
  .then(() => {
    console.log(forceSeed ? '[DB] Init & seed complete.' : '[DB] Init complete.');
    return closeDatabase();
  })
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[DB] Failed:', err);
    process.exit(1);
  });
