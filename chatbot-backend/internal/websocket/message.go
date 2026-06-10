package websocket

type Envelope struct {
	Event string      `json:"event"`
	Data  interface{} `json:"data"`
}

type SendMessagePayload struct {
	SenderID   uint   `json:"senderId"`
	ReceiverID uint   `json:"receiverId"`
	Content    string `json:"content"`
}

type TypingStatePayload struct {
	ReceiverID uint `json:"receiverId"`
	IsTyping   bool `json:"isTyping"`
}
