package services

import (
	"chatbot-backend/internal/models"

	"gorm.io/gorm"
)

func FindRequestsBetween(db *gorm.DB, userA, userB uint) ([]models.ChatRequest, error) {
	var requests []models.ChatRequest
	err := db.Where(
		"(sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)",
		userA, userB, userB, userA,
	).Order("created_at DESC").Find(&requests).Error
	return requests, err
}

func GetConnectionStatus(db *gorm.DB, userA, userB uint) string {
	requests, err := FindRequestsBetween(db, userA, userB)
	if err != nil || len(requests) == 0 {
		return "no_connection"
	}

	for _, r := range requests {
		if r.Status == "accepted" {
			return "accepted"
		}
	}
	for _, r := range requests {
		if r.Status == "pending" {
			return "pending"
		}
	}
	return "no_connection"
}

func CanSendMessage(db *gorm.DB, senderID, receiverID, botUserID uint) bool {
	return GetConnectionStatus(db, senderID, receiverID) == "accepted"
}
