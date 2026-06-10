package handlers

import (
	"net/http"
	"strconv"

	"chatbot-backend/internal/middleware"
	"chatbot-backend/internal/models"
	"chatbot-backend/internal/services"
	"chatbot-backend/internal/websocket"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type MessageHandler struct {
	DB  *gorm.DB
	Hub *websocket.Hub
}

type sendMessageRequest struct {
	SenderID   string `json:"senderId"`
	ReceiverID string `json:"receiverId" binding:"required"`
	Content    string `json:"content" binding:"required"`
}

func (h *MessageHandler) Send(c *gin.Context) {
	var req sendMessageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	senderID := middleware.GetUserID(c)
	receiverParsed, err := strconv.ParseUint(req.ReceiverID, 10, 64)
	if err != nil || receiverParsed == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid receiverId"})
		return
	}
	receiverID := uint(receiverParsed)

	if req.SenderID != "" {
		senderParsed, err := strconv.ParseUint(req.SenderID, 10, 64)
		if err != nil || uint(senderParsed) != senderID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "senderId does not match authenticated user"})
			return
		}
	}

	if !services.CanSendMessage(h.DB, senderID, receiverID, 0) {
		c.JSON(http.StatusForbidden, gin.H{"error": "chat request must be accepted before messaging"})
		return
	}

	message := models.Message{
		SenderID:   senderID,
		ReceiverID: receiverID,
		Content:    req.Content,
	}
	if err := h.DB.Create(&message).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save message"})
		return
	}

	// Real-time push to receiver if currently online.
	if h.Hub != nil && h.Hub.IsUserOnline(receiverID) {
		h.Hub.SendEvent(receiverID, "receive_message", message)
	}

	c.JSON(http.StatusCreated, message)
}

func (h *MessageHandler) HistoryBetween(c *gin.Context) {
	senderID, err := strconv.ParseUint(c.Param("senderId"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid sender id"})
		return
	}
	receiverID, err := strconv.ParseUint(c.Param("receiverId"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid receiver id"})
		return
	}

	userID := middleware.GetUserID(c)
	if uint(senderID) != userID && uint(receiverID) != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "not allowed to view this conversation"})
		return
	}

	var messages []models.Message
	err = h.DB.Where(
		"(sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)",
		senderID, receiverID, receiverID, senderID,
	).Order("created_at ASC").Find(&messages).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not fetch messages"})
		return
	}

	c.JSON(http.StatusOK, messages)
}

func (h *MessageHandler) History(c *gin.Context) {
	receiverID, err := strconv.ParseUint(c.Param("receiverId"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid receiver id"})
		return
	}

	userID := middleware.GetUserID(c)

	var messages []models.Message
	err = h.DB.Where(
		"(sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)",
		userID, receiverID, receiverID, userID,
	).Order("created_at ASC").Find(&messages).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not fetch messages"})
		return
	}

	c.JSON(http.StatusOK, messages)
}
