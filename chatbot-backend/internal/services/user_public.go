package services

import (
	"chatbot-backend/internal/models"

	"github.com/gin-gonic/gin"
)

// UserPublic builds a safe JSON view of a user for API responses.
func UserPublic(u models.User, isOnline bool) gin.H {
	return gin.H{
		"id":          u.ID,
		"role":        UserRole(u),
		"firstName":   u.FirstName,
		"lastName":    u.LastName,
		"displayName": DisplayName(u),
		"email":       u.Email,
		"phoneNumber": u.PhoneNumber,
		"profilePic":  u.ProfilePic,
		"bio":         u.Bio,
		"isOnline":    isOnline,
		"isBot":       IsBotUser(u),
	}
}
