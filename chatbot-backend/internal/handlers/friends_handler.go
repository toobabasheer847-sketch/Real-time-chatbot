package handlers

import (
	"net/http"

	"chatbot-backend/internal/config"
	"chatbot-backend/internal/middleware"
	"chatbot-backend/internal/models"
	"chatbot-backend/internal/services"
	"chatbot-backend/internal/websocket"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type FriendsHandler struct {
	DB     *gorm.DB
	Hub    *websocket.Hub
	Config config.Config
	BotID  uint
}

func (h *FriendsHandler) List(c *gin.Context) {
	userID := middleware.GetUserID(c)

	var requests []models.ChatRequest
	err := h.DB.Where(
		"(sender_id = ? OR receiver_id = ?) AND status = ?",
		userID, userID, "accepted",
	).Find(&requests).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not load friends"})
		return
	}

	friendIDs := make(map[uint]struct{})
	for _, req := range requests {
		var friendID uint
		if req.SenderID == userID {
			friendID = req.ReceiverID
		} else if req.ReceiverID == userID {
			friendID = req.SenderID
		} else {
			// Defensive guard: skip malformed rows unrelated to current user.
			continue
		}
		if friendID == 0 || friendID == userID {
			continue
		}
		friendIDs[friendID] = struct{}{}
	}

	friends := make([]models.User, 0, len(friendIDs))
	for friendID := range friendIDs {
		var friend models.User
		if err := h.DB.Where("id = ? AND is_active = ?", friendID, true).First(&friend).Error; err == nil {
			friends = append(friends, friend)
		}
	}

	results := make([]gin.H, 0, len(friends)+1)
	for _, friend := range friends {
		results = append(results, services.UserPublic(friend, h.Hub.IsUserOnline(friend.ID)))
	}

	if h.Config.GeminiConfigured() && h.BotID > 0 {
		var botIncluded bool
		for _, u := range friends {
			if u.ID == h.BotID {
				botIncluded = true
				break
			}
		}
		if !botIncluded {
			var bot models.User
			if err := h.DB.First(&bot, h.BotID).Error; err == nil {
				_ = services.EnsureBotConnection(h.DB, userID, h.BotID)
				results = append([]gin.H{services.UserPublic(bot, h.Hub.IsUserOnline(bot.ID))}, results...)
			}
		}
	}

	c.JSON(http.StatusOK, results)
}
