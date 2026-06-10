package services

import (
	"chatbot-backend/internal/auth"
	"chatbot-backend/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

const (
	BotUsername = "talkflow_ai"
	BotEmail    = "ai@talkflow.local"
)

// EnsureBotUser creates or returns the Gemini AI system user.
func EnsureBotUser(db *gorm.DB) (uint, error) {
	var user models.User
	err := db.Where("username = ?", BotUsername).First(&user).Error
	if err == nil {
		return user.ID, nil
	}
	if err != gorm.ErrRecordNotFound {
		return 0, err
	}
    
	hash, err := auth.HashPassword(uuid.NewString())
	if err != nil {
		return 0, err
	}
    
	user = models.User{
		Username:   BotUsername,
		Email:      BotEmail,
		Password:   hash,
		IsActive:   true,
		Bio:        "Your TalkFlow AI assistant powered by Gemini.",
		ProfilePic: "",
	}
	if err := db.Create(&user).Error; err != nil {
		return 0, err
	}
	return user.ID, nil
}

// EnsureBotConnection grants messaging access between a human and the AI bot.
func EnsureBotConnection(db *gorm.DB, userID, botID uint) error {
	if userID == botID {
		return nil
	}
	status := GetConnectionStatus(db, userID, botID)
	if status == "accepted" {
		return nil
	}

	requests, _ := FindRequestsBetween(db, userID, botID)
	for _, r := range requests {
		if r.Status == "accepted" {
			return nil
		}
		if r.Status == "pending" {
			r.Status = "accepted"
			return db.Save(&r).Error
		}
	}

	req := models.ChatRequest{
		SenderID:   userID,
		ReceiverID: botID,
		Status:     "accepted",
	}
	return db.Create(&req).Error
}
