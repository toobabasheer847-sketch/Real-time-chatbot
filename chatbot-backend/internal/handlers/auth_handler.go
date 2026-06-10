package handlers

import (
	"net/http"
	"strings"
	"time"

	"chatbot-backend/internal/auth"
	"chatbot-backend/internal/models"
	"chatbot-backend/internal/services"
	"chatbot-backend/internal/websocket"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type AuthHandler struct {
	DB        *gorm.DB
	JWTSecret string
	Hub       *websocket.Hub
	BotUserID uint
}

type signupRequest struct {
	FirstName   string `json:"firstName" binding:"required,min=1,max=100"`
	LastName    string `json:"lastName" binding:"required,min=1,max=100"`
	Email       string `json:"email" binding:"required,email"`
	PhoneNumber string `json:"phoneNumber" binding:"required,min=7,max=20"`
	Password    string `json:"password" binding:"required,min=6"`
}

type loginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

func (h *AuthHandler) Signup(c *gin.Context) {
	var req signupRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
        
	req.FirstName = strings.TrimSpace(req.FirstName)
	req.LastName = strings.TrimSpace(req.LastName)
	req.PhoneNumber = strings.TrimSpace(req.PhoneNumber)
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))

	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not hash password"})
		return
	}

	user := models.User{
		FirstName:   req.FirstName,
		LastName:    req.LastName,
		PhoneNumber: req.PhoneNumber,
		Email:       req.Email,
		Password:    hash,
		IsActive:    true,
	}
      
	if err := h.DB.Create(&user).Error; err != nil {
		if strings.Contains(err.Error(), "duplicate") || strings.Contains(err.Error(), "unique") {
			c.JSON(http.StatusConflict, gin.H{"error": "this email is already registered"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not create user"})
		return
	}

	role := services.UserRole(user)
	token, err := auth.GenerateToken(user.ID, services.DisplayName(user), role, h.JWTSecret)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not generate token"})
		return
	}

	if h.BotUserID > 0 {
		_ = services.EnsureBotConnection(h.DB, user.ID, h.BotUserID)
	}

	c.JSON(http.StatusCreated, gin.H{
		"token": token,
		"role":  role,
		"userId": user.ID,
		"user":  authUserJSON(user, h.Hub),
	})
}

func (h *AuthHandler) Login(c *gin.Context) {
	var req loginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	req.Email = strings.ToLower(strings.TrimSpace(req.Email))

	var user models.User
	if err := h.DB.Where("email = ?", req.Email).First(&user).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid email or password"})
		return
	}

	if !user.IsActive || user.Password == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "account is not activated. Check your invitation email"})
		return
	}

	if !auth.CheckPassword(user.Password, req.Password) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid email or password"})
		return
	}
   
	role := services.UserRole(user)
	token, err := auth.GenerateToken(user.ID, services.DisplayName(user), role, h.JWTSecret)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not generate token"})
		return
	}
         
	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"role":  role,
		"userId": user.ID,
		"user":  authUserJSON(user, h.Hub),
	})
}
               
func authUserJSON(user models.User, hub *websocket.Hub) gin.H {
	online := user.IsOnline
	if hub != nil {
		online = hub.IsUserOnline(user.ID)
	}
	return services.UserPublic(user, online)
}

func (h *AuthHandler) VerifyInvite(c *gin.Context) {
	token := strings.TrimSpace(c.Query("token"))
	if token == "" {
		c.JSON(http.StatusBadRequest, gin.H{"valid": false, "error": "token is required"})
		return
	}
           
	var user models.User
	if err := h.DB.Where("invitation_token = ?", token).First(&user).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"valid": false, "error": "invalid invitation token"})
		return
	}
      
	if user.InvitationExpiresAt == nil || user.InvitationExpiresAt.Before(time.Now()) {
		c.JSON(http.StatusOK, gin.H{"valid": false, "error": "invitation has expired"})
		return
	}

	if user.IsActive {
		c.JSON(http.StatusOK, gin.H{"valid": false, "error": "account is already activated"})
		return
	}

	resp := gin.H{
		"valid":       true,
		"email":       user.Email,
		"displayName": services.DisplayName(user),
	}
	if user.InvitedByID != nil {
		resp["inviterId"] = *user.InvitedByID
	}
	c.JSON(http.StatusOK, resp)
}

type setupPasswordRequest struct {
	Token    string `json:"token" binding:"required"`
	Password string `json:"password" binding:"required,min=6"`
}

func (h *AuthHandler) SetupPassword(c *gin.Context) {
	var req setupPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var user models.User
	if err := h.DB.Where("invitation_token = ?", req.Token).First(&user).Error; err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid invitation token"})
		return
	}

	if user.InvitationExpiresAt == nil || user.InvitationExpiresAt.Before(time.Now()) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invitation has expired"})
		return
	}

	if user.IsActive {
		c.JSON(http.StatusBadRequest, gin.H{"error": "account is already activated"})
		return
	}

	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not hash password"})
		return
	}

	user.Password = hash
	user.IsActive = true
	user.InvitationToken = nil
	user.InvitationExpiresAt = nil

	if err := h.DB.Save(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not activate account"})
		return
	}

	if err := services.AcceptPendingRequestsForReceiver(h.DB, user.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not unlock chat connections"})
		return
	}
	if user.InvitedByID != nil {
		_ = services.EnsureAcceptedConnection(h.DB, *user.InvitedByID, user.ID)
	}
	if h.BotUserID > 0 {
		_ = services.EnsureBotConnection(h.DB, user.ID, h.BotUserID)
	}

	broadcastChatRequestAccepted(h.DB, h.Hub, user.ID)

	role := services.UserRole(user)
	token, err := auth.GenerateToken(user.ID, services.DisplayName(user), role, h.JWTSecret)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not generate token"})
		return
	}

	resp := gin.H{
		"token": token,
		"role":  role,
		"userId": user.ID,
		"user":  authUserJSON(user, h.Hub),
	}
	if user.InvitedByID != nil {
		resp["inviterId"] = *user.InvitedByID
	}
	c.JSON(http.StatusOK, resp)
}
