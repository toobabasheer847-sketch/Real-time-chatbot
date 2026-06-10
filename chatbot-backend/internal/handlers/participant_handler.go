package handlers

import (
	"log"
	"net/http"
	"strings"
	"time"

	"chatbot-backend/internal/config"
	"chatbot-backend/internal/mail"
	"chatbot-backend/internal/middleware"
	"chatbot-backend/internal/models"
	"chatbot-backend/internal/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type ParticipantHandler struct {
	DB     *gorm.DB
	Config config.Config
}

type inviteParticipantRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Username string `json:"username" binding:"required,min=2,max=50"`
}

func (h *ParticipantHandler) Invite(c *gin.Context) {
	var req inviteParticipantRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.Username = strings.TrimSpace(req.Username)
	inviterID := middleware.GetUserID(c)

	var byEmail, byUsername models.User
	emailErr := h.DB.Where("email = ?", req.Email).First(&byEmail).Error
	usernameErr := h.DB.Where("username = ?", req.Username).First(&byUsername).Error

	if emailErr != nil && emailErr != gorm.ErrRecordNotFound {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify user"})
		return
	}
	if usernameErr != nil && usernameErr != gorm.ErrRecordNotFound {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify user"})
		return
	}

	emailFound := emailErr == nil
	usernameFound := usernameErr == nil

	if emailFound && byEmail.IsActive {
		c.JSON(http.StatusConflict, gin.H{"error": "this email is already registered"})
		return
	}
	if usernameFound && byUsername.IsActive {
		c.JSON(http.StatusConflict, gin.H{"error": "this username is already taken"})
		return
	}

	var existing models.User
	switch {
	case emailFound && usernameFound:
		if byEmail.ID != byUsername.ID {
			c.JSON(http.StatusConflict, gin.H{
				"error": "this email belongs to one pending invite and this username belongs to another — use unique values or remove the old invite first",
			})
			return
		}
		existing = byEmail
	case emailFound:
		if usernameFound == false {
			var clash models.User
			if err := h.DB.Where("username = ? AND id <> ?", req.Username, byEmail.ID).First(&clash).Error; err == nil {
				if clash.IsActive {
					c.JSON(http.StatusConflict, gin.H{"error": "this username is already taken"})
				} else {
					c.JSON(http.StatusConflict, gin.H{
						"error": "this username is reserved by another pending invitation — choose a different username",
					})
				}
				return
			} else if err != gorm.ErrRecordNotFound {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify user"})
				return
			}
		}
		existing = byEmail
		existing.Username = req.Username
	case usernameFound:
		var clash models.User
		if err := h.DB.Where("email = ? AND id <> ?", req.Email, byUsername.ID).First(&clash).Error; err == nil {
			if clash.IsActive {
				c.JSON(http.StatusConflict, gin.H{"error": "this email is already registered"})
			} else {
				c.JSON(http.StatusConflict, gin.H{
					"error": "this email is reserved by another pending invitation — use a different email",
				})
			}
			return
		} else if err != gorm.ErrRecordNotFound {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "could not verify user"})
			return
		}
		existing = byUsername
		existing.Email = req.Email
	}

	token := uuid.NewString()
	expiresAt := time.Now().Add(24 * time.Hour)
	setupURL := h.Config.FrontendURL + "/setup-password?token=" + token

	if existing.ID > 0 {
		existing.InvitationToken = &token
		existing.InvitationExpiresAt = &expiresAt
		existing.InvitedByID = &inviterID
		if err := h.DB.Save(&existing).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "could not update invitation"})
			return
		}
	} else {
		inviter := inviterID
		user := models.User{
			Username:            req.Username,
			Email:               req.Email,
			Password:            "",
			IsActive:            false,
			InvitationToken:     &token,
			InvitationExpiresAt: &expiresAt,
			InvitedByID:         &inviter,
		}
		if err := h.DB.Create(&user).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "could not create invitation"})
			return
		}
		existing = user
	}

	if err := services.EnsurePendingInviteRequest(h.DB, inviterID, existing.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not create chat connection request"})
		return
	}

	if err := mail.SendInvitation(h.Config, req.Email, req.Username, setupURL); err != nil {
		log.Printf("SMTP Mail Sending Failed: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "invitation saved but email could not be sent"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Invitation sent successfully",
		"email":   req.Email,
		"username": req.Username,
	})
}

// TestEmail sends a test message to ?to= and returns the raw SMTP error on failure.
func (h *ParticipantHandler) TestEmail(c *gin.Context) {
	to := strings.TrimSpace(c.Query("to"))
	if to == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "query parameter 'to' is required"})
		return
	}

	if err := mail.SendTest(h.Config, to); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": "Email sent successfully!"})
}
