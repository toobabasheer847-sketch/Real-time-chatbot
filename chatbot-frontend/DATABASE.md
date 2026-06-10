# Database

This React app does **not** manage the database.

All tables and migrations live in **`../chatbot-backend/db/schema.js`** (Drizzle ORM).

After schema changes:

```bash
cd ../chatbot-backend
npm run db:push
```

Then restart the Go API (`go run ./cmd/server`).
