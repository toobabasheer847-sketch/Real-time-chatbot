/**
 * Non-interactive schema sync helper (run when drizzle-kit push prompts block CI).
 * Prefer: npm run db:push
 */
import 'dotenv/config';
import pg from 'pg';

const sql = `
-- users: invite / auth columns
ALTER TABLE users ADD COLUMN IF NOT EXISTS email varchar(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invitation_token varchar(64);
ALTER TABLE users ADD COLUMN IF NOT EXISTS invitation_expires_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_by_id integer;
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_pic varchar(512);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_online boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name varchar(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name varchar(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_number varchar(20);
ALTER TABLE users ALTER COLUMN username DROP NOT NULL;

UPDATE users SET is_active = true
WHERE password IS NOT NULL AND password <> '' AND invitation_token IS NULL;

-- chat_requests: ensure integer ids (skip if table missing)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'chat_requests') THEN
    NULL;
  ELSE
    CREATE TABLE chat_requests (
      id serial PRIMARY KEY,
      sender_id integer NOT NULL,
      receiver_id integer NOT NULL,
      status varchar(20) NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now()
    );
  END IF;
END $$;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'messages') THEN
    NULL;
  ELSE
    CREATE TABLE messages (
      id serial PRIMARY KEY,
      sender_id integer NOT NULL,
      receiver_id integer NOT NULL,
      content text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  END IF;
END $$;
`;

async function main() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query(sql);
  const { rows } = await client.query(`
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_name = 'users' ORDER BY ordinal_position;
  `);
  console.log('users columns:', rows.map((r) => r.column_name).join(', '));
  await client.end();
  console.log('Schema apply complete.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
