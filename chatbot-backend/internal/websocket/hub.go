package websocket

import (
	"encoding/json"
	"log"
	"strconv"
	"sync"

	"chatbot-backend/internal/ai"
	"chatbot-backend/internal/config"
	"chatbot-backend/internal/models"
	"chatbot-backend/internal/services"

	"gorm.io/gorm"
)

type Hub struct {
	db          *gorm.DB
	cfg         config.Config
	botUserID   uint
	clients     map[string]*Client
	register    chan *Client
	unregister  chan *Client
	mu          sync.RWMutex
}

func NewHub(db *gorm.DB, cfg config.Config, botUserID uint) *Hub {
	return &Hub{
		db:         db,
		cfg:        cfg,
		botUserID:  botUserID,
		clients:    make(map[string]*Client),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			key := h.clientKey(client.UserID)
			if existing, ok := h.clients[key]; ok {
				close(existing.Send)
				existing.Conn.Close()
			}
			h.clients[key] = client
			h.mu.Unlock()
			h.setUserOnline(client.UserID, true)
			log.Printf("User %d connected via WebSocket", client.UserID)

		case client := <-h.unregister:
			h.mu.Lock()
			key := h.clientKey(client.UserID)
			if current, ok := h.clients[key]; ok && current == client {
				delete(h.clients, key)
				close(client.Send)
			}
			h.mu.Unlock()
			h.setUserOnline(client.UserID, false)
			log.Printf("User %d disconnected from WebSocket", client.UserID)
		}
	}
}

func (h *Hub) IsUserOnline(userID uint) bool {
	h.mu.RLock()
	_, ok := h.clients[h.clientKey(userID)]
	h.mu.RUnlock()
	return ok
}

func (h *Hub) SendEvent(userID uint, event string, data interface{}) {
	h.mu.RLock()
	client, ok := h.clients[h.clientKey(userID)]
	h.mu.RUnlock()
	if ok {
		client.sendJSON(event, data)
	}
}

func (h *Hub) setUserOnline(userID uint, online bool) {
	_ = h.db.Model(&models.User{}).Where("id = ?", userID).Update("is_online", online)

	var user models.User
	if err := h.db.First(&user, userID).Error; err != nil {
		return
	}

	friendIDs, err := services.ListFriendIDs(h.db, userID)
	if err != nil {
		return
	}

	payload := map[string]interface{}{
		"userId":   userID,
		"displayName": services.DisplayName(user),
		"isOnline": online,
	}
	for _, fid := range friendIDs {
		h.SendEvent(fid, "presence_update", payload)
	}
}

func (h *Hub) handleIncoming(client *Client, raw []byte) {
	var envelope Envelope
	if err := json.Unmarshal(raw, &envelope); err != nil {
		return
	}

	switch envelope.Event {
	case "send_message":
		h.handleSendMessage(client, envelope.Data)
	case "typing_state":
		h.handleTypingState(client, envelope.Data)
	case "ping":
		client.sendJSON("pong", map[string]interface{}{"ts": envelope.Data})
	}
}

func (h *Hub) handleTypingState(client *Client, data interface{}) {
	bytes, err := json.Marshal(data)
	if err != nil {
		return
	}

	var payload TypingStatePayload
	if err := json.Unmarshal(bytes, &payload); err != nil {
		return
	}

	if payload.ReceiverID == 0 || payload.ReceiverID == client.UserID {
		return
	}

	h.SendEvent(payload.ReceiverID, "typing_state", map[string]interface{}{
		"senderId":   client.UserID,
		"receiverId": payload.ReceiverID,
		"isTyping":   payload.IsTyping,
	})
}

func (h *Hub) handleSendMessage(client *Client, data interface{}) {
	bytes, err := json.Marshal(data)
	if err != nil {
		return
	}

	var payload map[string]interface{}
	if err := json.Unmarshal(bytes, &payload); err != nil {
		return
	}

	content, _ := payload["content"].(string)
	receiverID, ok := parseFlexibleID(payload["receiverId"])
	if !ok || content == "" || receiverID == 0 {
		log.Printf("invalid send_message payload: %#v", payload)
		return
	}

	if rawSender, hasSender := payload["senderId"]; hasSender {
		if senderID, ok := parseFlexibleID(rawSender); ok && senderID != 0 && senderID != client.UserID {
			log.Printf("senderId mismatch: payload=%d token=%d", senderID, client.UserID)
			return
		}
	}

	senderID := client.UserID

	if h.botUserID > 0 && receiverID == h.botUserID {
		_ = services.EnsureBotConnection(h.db, senderID, h.botUserID)
	}

	if !services.CanSendMessage(h.db, senderID, receiverID, h.botUserID) {
		client.sendJSON("message_blocked", map[string]interface{}{
			"reason":     "Chat request must be accepted before messaging.",
			"senderId":   senderID,
			"receiverId": receiverID,
		})
		return
	}

	log.Printf("Saving message from user %d to user %d", senderID, receiverID)
	log.Printf(
		"Routing real-time message from %s to %s\n",
		strconv.FormatUint(uint64(senderID), 10),
		strconv.FormatUint(uint64(receiverID), 10),
	)

	message := models.Message{
		SenderID:   senderID,
		ReceiverID: receiverID,
		Content:    content,
	}

	if err := h.db.Create(&message).Error; err != nil {
		log.Printf("DB Error on save: %v\n", err)
		return
	}

	client.sendJSON("message_sent", message)
	h.deliverToReceiver(senderID, receiverID, message)

	if h.botUserID > 0 && receiverID == h.botUserID && h.cfg.GeminiConfigured() {
		go h.replyWithGemini(senderID, content)
	}
}

func parseFlexibleID(v interface{}) (uint, bool) {
	switch val := v.(type) {
	case float64:
		if val <= 0 {
			return 0, false
		}
		return uint(val), true
	case string:
		if val == "" {
			return 0, false
		}
		parsed, err := strconv.ParseUint(val, 10, 64)
		if err != nil || parsed == 0 {
			return 0, false
		}
		return uint(parsed), true
	default:
		return 0, false
	}
}

func (h *Hub) clientKey(userID uint) string {
	return strconv.FormatUint(uint64(userID), 10)
}

func (h *Hub) deliverToReceiver(senderID, receiverID uint, message models.Message) {
	if !h.IsUserOnline(receiverID) {
		log.Printf("receiver %d is offline; stored message for later fetch", receiverID)
	}
	h.SendEvent(receiverID, "receive_message", message)

	var sender models.User
	if err := h.db.First(&sender, senderID).Error; err != nil {
		return
	}

	h.SendEvent(receiverID, "message_notification", map[string]interface{}{
		"message":      message,
		"senderId":     senderID,
		"senderUsername": services.DisplayName(sender),
		"profilePic":   sender.ProfilePic,
	})
}

func (h *Hub) replyWithGemini(userID uint, userText string) {
	history := h.loadBotHistory(userID, 10)
	reply, err := ai.GenerateReply(h.cfg.GeminiAPIKey, userText, history)
	if err != nil {
		log.Printf("gemini reply failed: %v", err)
		errMsg := models.Message{
			SenderID:   h.botUserID,
			ReceiverID: userID,
			Content:    "Sorry, I could not generate a reply right now. Please try again.",
		}
		if err := h.db.Create(&errMsg).Error; err == nil {
			h.SendEvent(userID, "receive_message", errMsg)
		}
		return
	}

	botMessage := models.Message{
		SenderID:   h.botUserID,
		ReceiverID: userID,
		Content:    reply,
	}
	if err := h.db.Create(&botMessage).Error; err != nil {
		log.Printf("failed to save bot message: %v", err)
		return
	}

	h.deliverToReceiver(h.botUserID, userID, botMessage)
}

func (h *Hub) loadBotHistory(userID uint, limit int) [][2]string {
	var rows []models.Message
	err := h.db.Where(
		"(sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)",
		userID, h.botUserID, h.botUserID, userID,
	).Order("created_at DESC").Limit(limit).Find(&rows).Error
	if err != nil || len(rows) == 0 {
		return nil
	}

	pairs := make([][2]string, 0, len(rows))
	for i := len(rows) - 1; i >= 0; i-- {
		m := rows[i]
		if m.SenderID == userID {
			pairs = append(pairs, [2]string{m.Content, ""})
		} else {
			if len(pairs) > 0 && pairs[len(pairs)-1][1] == "" {
				pairs[len(pairs)-1][1] = m.Content
			} else {
				pairs = append(pairs, [2]string{"", m.Content})
			}
		}
	}
	return pairs
}
