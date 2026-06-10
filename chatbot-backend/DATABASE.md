# Database ownership (Drizzle ORM)

PostgreSQL schema is **only** defined and migrated from this folder:

| File | Purpose |
|------|---------|
| `db/schema.js` | Source of truth (tables & columns) |
| `drizzle.config.js` | Drizzle Kit config |
| `drizzle/` | Generated SQL snapshots (after `db:generate`) |

The **Go backend never runs migrations**. It connects as a client via GORM.

## Apply schema changes

```bash
cd chatbot-backend
# copy .env with DATABASE_URL
npm install
npm run db:push
```

## Tables (must match Go `internal/models`)

### `users`
| Column | Type |
|--------|------|
| `id` | serial PK |
| `username` | varchar(50) unique, nullable (legacy / AI bot only) |
| `first_name` | varchar(100), nullable |
| `last_name` | varchar(100), nullable |
| `phone_number` | varchar(20), nullable |
| `email` | varchar(255) unique |
| `password` | text |
| `is_active` | boolean |
| `invitation_token` | varchar(64) unique, nullable |
| `invitation_expires_at` | timestamptz, nullable |
| `invited_by_id` | integer, nullable |
| `profile_pic` | varchar(512), nullable |
| `bio` | text, nullable |
| `is_online` | boolean, default false |
| `created_at` | timestamptz |

### `chat_requests`
| Column | Type |
|--------|------|
| `id` | serial PK |
| `sender_id` | integer |
| `receiver_id` | integer |
| `status` | varchar(20) — `pending`, `accepted`, `rejected` |
| `created_at` | timestamptz |

### `messages`
| Column | Type |
|--------|------|
| `id` | serial PK |
| `sender_id` | integer |
| `receiver_id` | integer |
| `content` | text |
| `created_at` | timestamptz |

## Legacy note

If your database still has **varchar** `sender_id` / `receiver_id` from the old Node app, run `npm run db:push` after backing up, or migrate data manually to integer IDs to match this schema.
