package services

import (
	"chatbot-backend/internal/models"

	"gorm.io/gorm"
)

// EnsurePendingInviteRequest creates admin → participant pending request at invite time.
func EnsurePendingInviteRequest(db *gorm.DB, inviterID, participantID uint) error {
	if inviterID == 0 || participantID == 0 || inviterID == participantID {
		return nil
	}

	status := GetConnectionStatus(db, inviterID, participantID)
	if status == "accepted" || status == "pending" {
		return nil
	}

	req := models.ChatRequest{
		SenderID:   inviterID,
		ReceiverID: participantID,
		Status:     "pending",
	}
	return db.Create(&req).Error
}

// AcceptPendingRequestsForReceiver accepts all pending invites addressed to the participant.
func AcceptPendingRequestsForReceiver(db *gorm.DB, receiverID uint) error {
	if receiverID == 0 {
		return nil
	}
	return db.Model(&models.ChatRequest{}).
		Where("receiver_id = ? AND status = ?", receiverID, "pending").
		Update("status", "accepted").Error
}

// EnsureAcceptedConnection links inviter and participant for immediate chat.
func EnsureAcceptedConnection(db *gorm.DB, inviterID, participantID uint) error {
	if inviterID == 0 || participantID == 0 || inviterID == participantID {
		return nil
	}

	status := GetConnectionStatus(db, inviterID, participantID)
	if status == "accepted" {
		return nil
	}

	requests, _ := FindRequestsBetween(db, inviterID, participantID)
	for _, r := range requests {
		if r.Status == "accepted" {
			return nil
		}
		if r.Status == "pending" {
			return db.Model(&models.ChatRequest{}).Where("id = ?", r.ID).Update("status", "accepted").Error
		}
	}

	req := models.ChatRequest{
		SenderID:   inviterID,
		ReceiverID: participantID,
		Status:     "accepted",
	}
	return db.Create(&req).Error
}
