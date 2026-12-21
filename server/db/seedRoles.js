import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { initDatabase, closeDatabase } from './index.js';
import { ROLE_USERS } from './seedData.js';

async function main() {
  const repo = await initDatabase();
  const creds = [];

  for (const u of ROLE_USERS) {
    const password = `TS27-${crypto.randomBytes(5).toString('base64url')}`;
    const password_hash = await bcrypt.hash(password, 12);
    await repo.upsertRoleUser({
      username: u.username,
      password_hash,
      display_name: u.display_name,
      role: u.role,
      assigned_event_slug: u.assigned_event_slug,
    });
    creds.push({
      username: u.username,
      password,
      role: u.role,
      display_name: u.display_name,
      assigned_event_slug: u.assigned_event_slug || '-',
    });
    console.log(`[Roles] Seeded "${u.username}" (${u.role})`);
  }

  const outDir = path.join(config.rootDir, 'server', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'role-credentials.txt');
  const lines = [
    "TECHSYS'27 ROLE ACCOUNTS (LOCAL ONLY - GITIGNORED)",
    'Login URL: http://localhost:5000/admin/login',
    '',
    ...creds.map(
      (c) =>
        `${c.display_name}\n  Username: ${c.username}\n  Password: ${c.password}\n  Role: ${c.role}\n`
    ),
  ];
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(`[Roles] Credentials saved to ${outPath}`);
  console.log('\n--- CREDENTIALS SUMMARY ---');
  for (const c of creds) {
    console.log(`${c.username} | ${c.password} | ${c.display_name}`);
  }
  await closeDatabase();
}

main().catch((err) => {
  console.error('[Roles Seed Failed]', err);
  process.exit(1);
});
