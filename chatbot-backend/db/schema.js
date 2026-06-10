/**
 * Source of truth for PostgreSQL schema (managed by Drizzle Kit only).
 * Go backend is a read/write client — do not use GORM AutoMigrate.
 *
 * Apply changes: npm run db:push
 */
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  username: varchar('username', { length: 50 }).unique(),
  firstName: varchar('first_name', { length: 100 }),
  lastName: varchar('last_name', { length: 100 }),
  phoneNumber: varchar('phone_number', { length: 20 }),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: text('password').notNull().default(''),
  isActive: boolean('is_active').notNull().default(false),
  invitationToken: varchar('invitation_token', { length: 64 }).unique(),
  invitationExpiresAt: timestamp('invitation_expires_at', {
    withTimezone: true,
  }),
  invitedById: integer('invited_by_id'),
  profilePic: varchar('profile_pic', { length: 512 }),
  bio: text('bio'),
  isOnline: boolean('is_online').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const chatRequests = pgTable('chat_requests', {
  id: serial('id').primaryKey(),
  senderId: integer('sender_id').notNull(),
  receiverId: integer('receiver_id').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  senderId: integer('sender_id').notNull(),
  receiverId: integer('receiver_id').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
