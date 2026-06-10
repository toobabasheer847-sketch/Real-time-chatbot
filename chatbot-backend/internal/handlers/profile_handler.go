package handlers

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"chatbot-backend/internal/middleware"
	"chatbot-backend/internal/models"
	"chatbot-backend/internal/services"
	"chatbot-backend/internal/websocket"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

const maxUploadBytes = 5 << 20 // 5 MB

type ProfileHandler struct {
	DB         *gorm.DB
	Hub        *websocket.Hub
	UploadsDir string
}

type updateProfileRequest struct {
	FirstName   string  `json:"firstName" binding:"omitempty,min=1,max=100"`
	LastName    string  `json:"lastName" binding:"omitempty,min=1,max=100"`
	PhoneNumber string  `json:"phoneNumber" binding:"omitempty,min=7,max=20"`
	Bio         *string `json:"bio" binding:"omitempty,max=500"`
}

func (h *ProfileHandler) GetMe(c *gin.Context) {
	userID := middleware.GetUserID(c)

	var user models.User
	if err := h.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}

	body := services.UserPublic(user, h.Hub.IsUserOnline(user.ID))
	body["role"] = services.UserRole(user)
	c.JSON(http.StatusOK, body)
}

func (h *ProfileHandler) Update(c *gin.Context) {
	var req updateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID := middleware.GetUserID(c)

	var user models.User
	if err := h.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}

	if req.FirstName != "" {
		user.FirstName = strings.TrimSpace(req.FirstName)
	}
	if req.LastName != "" {
		user.LastName = strings.TrimSpace(req.LastName)
	}
	if req.PhoneNumber != "" {
		user.PhoneNumber = strings.TrimSpace(req.PhoneNumber)
	}

	if req.Bio != nil {
		user.Bio = strings.TrimSpace(*req.Bio)
	}

	if err := h.DB.Save(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not update profile"})
		return
	}

	body := services.UserPublic(user, h.Hub.IsUserOnline(user.ID))
	body["role"] = services.UserRole(user)
	c.JSON(http.StatusOK, body)
}

func (h *ProfileHandler) Upload(c *gin.Context) {
	userID := middleware.GetUserID(c)

	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "file is required"})
		return
	}

	if file.Size > maxUploadBytes {
		c.JSON(http.StatusBadRequest, gin.H{"error": "file must be 5 MB or smaller"})
		return
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp":
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "only jpg, png, and webp images are allowed"})
		return
	}

	if err := os.MkdirAll(h.UploadsDir, 0o755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not create uploads directory"})
		return
	}

	filename := fmt.Sprintf("%d_%s%s", userID, uuid.NewString(), ext)
	dest := filepath.Join(h.UploadsDir, filename)

	if err := c.SaveUploadedFile(file, dest); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save file"})
		return
	}

	profilePath := "/uploads/" + filename

	var user models.User
	if err := h.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}

	if user.ProfilePic != "" {
		oldName := strings.TrimPrefix(user.ProfilePic, "/uploads/")
		if oldName != "" && oldName != user.ProfilePic {
			_ = os.Remove(filepath.Join(h.UploadsDir, oldName))
		}
	}

	user.ProfilePic = profilePath
	if err := h.DB.Save(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not update profile picture"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"profilePic": profilePath,
		"user":       services.UserPublic(user, h.Hub.IsUserOnline(user.ID)),
	})
}
