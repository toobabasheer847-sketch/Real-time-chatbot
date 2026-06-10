package websocket

import (
	"net/http"
	"strconv"
	"strings"

	"chatbot-backend/internal/auth"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type Handler struct {
	Hub       *Hub
	JWTSecret string
}

func (h *Handler) Serve(c *gin.Context) {
	token := c.Query("token")
	if token == "" {
		authHeader := c.GetHeader("Authorization")
		if strings.HasPrefix(authHeader, "Bearer ") {
			token = strings.TrimPrefix(authHeader, "Bearer ")
		}
	}

	if token == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "missing token"})
		return
	}

	claims, err := auth.ParseToken(token, h.JWTSecret)
	if err != nil {
		// Fallback for local/dev troubleshooting: accept explicit userId query.
		userIDRaw := strings.TrimSpace(c.Query("userId"))
		if userIDRaw == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid token"})
			return
		}
		userIDParsed, parseErr := strconv.ParseUint(userIDRaw, 10, 64)
		if parseErr != nil || userIDParsed == 0 {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid token and invalid userId fallback"})
			return
		}
		claims = &auth.Claims{UserID: uint(userIDParsed), Role: "participant"}
	}

	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}

	client := &Client{
		Hub:    h.Hub,
		UserID: claims.UserID,
		Conn:   conn,
		Send:   make(chan []byte, 256),
	}

	h.Hub.register <- client

	go client.writePump()
	go client.readPump()
}
