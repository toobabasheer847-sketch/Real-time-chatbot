# TalkFlow Backend (Go)

Production-oriented real-time chat API built with **Gin**, **GORM** (client only), **PostgreSQL**, **JWT**, and **Gorilla WebSocket**.

**Schema is owned by Drizzle ORM** (`db/schema.js`). The Go server does **not** run migrations. See [DATABASE.md](./DATABASE.md).

## Setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and `JWT_SECRET`.
2. Apply database schema with Drizzle:
   ```bash
   npm install
   npm run db:push
   ```
3. Start the Go API:

```bash
cd chatbot-backend
go mod tidy
go run ./cmd/server
```

Server listens on `http://localhost:5000`.

## REST API

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/signup` | No | Register user |
| POST | `/api/auth/login` | No | Login, returns JWT |
| POST | `/api/participants/invite` | JWT | Email invite `{ "email", "username" }` |
| GET | `/api/auth/verify-invite?token=` | No | Validate invite token |
| POST | `/api/auth/setup-password` | No | Complete onboarding |
| GET | `/api/users/search?query=` | JWT | Search users |
| POST | `/api/chat-requests/send` | JWT | Send invite `{ "receiverId": 2 }` |
| GET | `/api/chat-requests/pending` | JWT | Pending invites |
| POST | `/api/chat-requests/respond` | JWT | Accept/decline `{ "requestId", "status" }` |
| GET | `/api/chat-requests/status/:receiverId` | JWT | Connection status |
| GET | `/api/messages/:receiverId` | JWT | Message history |

## WebSocket

Connect: `ws://localhost:5000/ws?token=<JWT>`

### Client → Server

```json
{ "event": "send_message", "data": { "receiverId": 2, "content": "Hello" } }
```

### Server → Client

- `message_sent` — echo to sender
- `receive_message` — deliver to online receiver
- `message_blocked` — chat not accepted
- `new_chat_request` — invite received
- `chat_request_accepted` — both users unlocked
