package services

import (
	"strings"

	"chatbot-backend/internal/models"
)

// DisplayName returns the best label for a user in UI and notifications.
func DisplayName(u models.User) string {
	if u.Username == BotUsername {
		return "TalkFlow AI"
	}
	name := strings.TrimSpace(u.FirstName + " " + u.LastName)
	if name != "" {
		return name
	}
	if u.Email != "" {
		return u.Email
	}
	if u.Username != "" {
		return u.Username
	}
	return "User"
}

// IsBotUser reports whether the row is the system AI account.
func IsBotUser(u models.User) bool {
	return u.Username == BotUsername || u.Email == BotEmail
}
