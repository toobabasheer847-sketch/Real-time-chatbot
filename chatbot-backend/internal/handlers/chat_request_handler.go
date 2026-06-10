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

type ChatRequestHandler struct {
	DB  *gorm.DB
	Hub *websocket.Hub
}

type sendRequestBody struct {
	ReceiverID uint `json:"receiverId" binding:"required"`
}

type respondRequestBody struct {
	RequestID uint   `json:"requestId" binding:"required"`
	Status    string `json:"status" binding:"required,oneof=accepted rejected"`
}

func chatRequestPayload(req models.ChatRequest, senderUsername string) gin.H {
	return gin.H{
		"id":             req.ID,
		"senderId":       req.SenderID,
		"receiverId":     req.ReceiverID,
		"senderUsername": senderUsername,
		"status":         req.Status,
		"createdAt":      req.CreatedAt,
	}
}

func (h *ChatRequestHandler) Send(c *gin.Context) {
	var body sendRequestBody
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	senderID := middleware.GetUserID(c)
	if body.ReceiverID == senderID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "cannot send a request to yourself"})
		return
	}

	var receiver models.User
	if err := h.DB.First(&receiver, body.ReceiverID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "receiver not found"})
		return
	}

	requests, _ := services.FindRequestsBetween(h.DB, senderID, body.ReceiverID)
	for _, r := range requests {
		if r.Status == "accepted" || r.Status == "pending" {
			var sender models.User
			_ = h.DB.First(&sender, r.SenderID)
			c.JSON(http.StatusOK, chatRequestPayload(r, services.DisplayName(sender)))
			return
		}
	}

	var sender models.User
	_ = h.DB.First(&sender, senderID)

	newRequest := models.ChatRequest{
		SenderID:   senderID,
		ReceiverID: body.ReceiverID,
		Status:     "pending",
	}
	if err := h.DB.Create(&newRequest).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not send request"})
		return
	}

	payload := chatRequestPayload(newRequest, services.DisplayName(sender))
	h.Hub.SendEvent(body.ReceiverID, "new_chat_request", payload)

	c.JSON(http.StatusCreated, payload)
}

func (h *ChatRequestHandler) Pending(c *gin.Context) {
	userID := middleware.GetUserID(c)

	var pending []models.ChatRequest
	if err := h.DB.Preload("Sender").
		Where("receiver_id = ? AND status = ?", userID, "pending").
		Order("created_at DESC").
		Find(&pending).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not fetch pending requests"})
		return
	}

	results := make([]gin.H, 0, len(pending))
	for _, r := range pending {
		results = append(results, chatRequestPayload(r, services.DisplayName(r.Sender)))
	}

	c.JSON(http.StatusOK, results)
}

func (h *ChatRequestHandler) Respond(c *gin.Context) {
	var body respondRequestBody
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID := middleware.GetUserID(c)

	var request models.ChatRequest
	if err := h.DB.Preload("Sender").First(&request, body.RequestID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "request not found"})
		return
	}

	if request.ReceiverID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "not allowed to respond to this request"})
		return
	}

	request.Status = body.Status
	if err := h.DB.Save(&request).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not update request"})
		return
	}

	payload := chatRequestPayload(request, services.DisplayName(request.Sender))

	if body.Status == "accepted" {
		h.Hub.SendEvent(request.SenderID, "chat_request_accepted", payload)
		h.Hub.SendEvent(request.ReceiverID, "chat_request_accepted", payload)
	}

	c.JSON(http.StatusOK, payload)
}

func (h *ChatRequestHandler) Status(c *gin.Context) {
	receiverID, err := strconv.ParseUint(c.Param("receiverId"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid receiver id"})
		return
	}

	senderID := middleware.GetUserID(c)
	status := services.GetConnectionStatus(h.DB, senderID, uint(receiverID))

	requests, _ := services.FindRequestsBetween(h.DB, senderID, uint(receiverID))
	var latest gin.H
	if len(requests) > 0 {
		var sender models.User
		_ = h.DB.First(&sender, requests[0].SenderID)
		latest = chatRequestPayload(requests[0], services.DisplayName(sender))
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  status,
		"request": latest,
	})
}
