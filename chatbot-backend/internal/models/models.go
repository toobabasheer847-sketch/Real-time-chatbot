package models

import "time"

// Struct tags map 1:1 to Drizzle columns in db/schema.js (snake_case).
// Do not use GORM AutoMigrate — apply schema changes with npm run db:push

const (
	TableUsers        = "users"
	TableChatRequests = "chat_requests"
	TableMessages     = "messages"
)

type User struct {
	ID                  uint       `gorm:"primaryKey;column:id" json:"id"`
	Username            string     `gorm:"column:username;size:50" json:"-"`
	FirstName           string     `gorm:"column:first_name;size:100" json:"firstName,omitempty"`
	LastName            string     `gorm:"column:last_name;size:100" json:"lastName,omitempty"`
	PhoneNumber         string     `gorm:"column:phone_number;size:20" json:"phoneNumber,omitempty"`
	Email               string     `gorm:"column:email;size:255;not null" json:"email"`
	Password            string     `gorm:"column:password;not null" json:"-"`
	IsActive            bool       `gorm:"column:is_active;not null" json:"isActive"`
	InvitationToken     *string    `gorm:"column:invitation_token;size:64" json:"-"`
	InvitationExpiresAt *time.Time `gorm:"column:invitation_expires_at" json:"-"`
	InvitedByID         *uint      `gorm:"column:invited_by_id" json:"-"`
	ProfilePic          string     `gorm:"column:profile_pic;size:512" json:"profilePic,omitempty"`
	Bio                 string     `gorm:"column:bio" json:"bio,omitempty"`
	IsOnline            bool       `gorm:"column:is_online;not null" json:"isOnline"`
	CreatedAt           time.Time  `gorm:"column:created_at;not null" json:"createdAt"`
}
  
func (User) TableName() string { return TableUsers }

type ChatRequest struct {
	ID         uint      `gorm:"primaryKey;column:id" json:"id"`
	SenderID   uint      `gorm:"column:sender_id;not null" json:"senderId"`
	ReceiverID uint      `gorm:"column:receiver_id;not null" json:"receiverId"`
	Status     string    `gorm:"column:status;size:20;not null" json:"status"`
	CreatedAt  time.Time `gorm:"column:created_at;not null" json:"createdAt"`
	Sender     User      `gorm:"foreignKey:SenderID;references:ID" json:"-"`
	Receiver   User      `gorm:"foreignKey:ReceiverID;references:ID" json:"-"`
}

func (ChatRequest) TableName() string { return TableChatRequests }

type Message struct {
	ID         uint      `gorm:"primaryKey;column:id" json:"id"`
	SenderID   uint      `gorm:"column:sender_id;not null" json:"senderId"`
	ReceiverID uint      `gorm:"column:receiver_id;not null" json:"receiverId"`
	Content    string    `gorm:"column:content;not null" json:"content"`
	CreatedAt  time.Time `gorm:"column:created_at;not null" json:"createdAt"`
}

func (Message) TableName() string { return TableMessages }
