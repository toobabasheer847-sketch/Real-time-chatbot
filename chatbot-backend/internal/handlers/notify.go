package handlers

import (
	"chatbot-backend/internal/models"
	"chatbot-backend/internal/services"
	"chatbot-backend/internal/websocket"

	"gorm.io/gorm"
)

// broadcastChatRequestAccepted notifies both parties on each accepted connection for userID.
func broadcastChatRequestAccepted(db *gorm.DB, hub *websocket.Hub, userID uint) {
	if hub == nil || userID == 0 {
		return
	}

	var requests []models.ChatRequest
	if err := db.Where(
		"(sender_id = ? OR receiver_id = ?) AND status = ?",
		userID, userID, "accepted",
	).Find(&requests).Error; err != nil {
		return
	}

	seen := make(map[uint]struct{})
	for _, r := range requests {
		if _, ok := seen[r.ID]; ok {
			continue
		}
		seen[r.ID] = struct{}{}

		var sender models.User
		_ = db.First(&sender, r.SenderID)
		payload := chatRequestPayload(r, services.DisplayName(sender))
		hub.SendEvent(r.SenderID, "chat_request_accepted", payload)
		hub.SendEvent(r.ReceiverID, "chat_request_accepted", payload)
	}
}
