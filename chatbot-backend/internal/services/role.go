package services

import "chatbot-backend/internal/models"

// UserRole derives UI role from persisted user attributes.
func UserRole(u models.User) string {
	if IsBotUser(u) {
		return "admin"
	}
	if u.InvitedByID != nil && *u.InvitedByID > 0 {
		return "participant"
	}
	return "admin"
}
