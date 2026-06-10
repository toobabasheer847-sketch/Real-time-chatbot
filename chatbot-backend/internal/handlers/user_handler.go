package handlers

import (
	"net/http"

	"chatbot-backend/internal/middleware"
	"chatbot-backend/internal/models"
	"chatbot-backend/internal/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type UserHandler struct {
	DB  *gorm.DB
	Hub interface{ IsUserOnline(uint) bool }
}

func (h *UserHandler) Search(c *gin.Context) {
	query := c.Query("query")
	userID := middleware.GetUserID(c)

	if query == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "query is required"})
		return
	}
  
	var users []models.User
	err := h.DB.Where(
		"(first_name ILIKE ? OR last_name ILIKE ? OR email ILIKE ?) AND id <> ? AND is_active = ? AND (username IS NULL OR username <> ?)",
		"%"+query+"%", "%"+query+"%", "%"+query+"%", userID, true, services.BotUsername,
	).
		Limit(20).
		Find(&users).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "search failed"})
		return
	}
	results := make([]gin.H, 0, len(users))
	for _, u := range users {
		online := u.IsOnline
		if h.Hub != nil {
			online = h.Hub.IsUserOnline(u.ID)
		}
		results = append(results, services.UserPublic(u, online))
	}

	c.JSON(http.StatusOK, results)
}
