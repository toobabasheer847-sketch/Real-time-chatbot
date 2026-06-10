package services

import (
	"chatbot-backend/internal/models"

	"gorm.io/gorm"
)

// ListFriendIDs returns distinct user IDs with an accepted chat connection.
func ListFriendIDs(db *gorm.DB, userID uint) ([]uint, error) {
	var requests []models.ChatRequest
	err := db.Where(
		"status = ? AND (sender_id = ? OR receiver_id = ?)",
		"accepted", userID, userID,
	).Find(&requests).Error
	if err != nil {
		return nil, err
	}

	seen := make(map[uint]struct{})
	ids := make([]uint, 0, len(requests))
	for _, r := range requests {
		var other uint
		if r.SenderID == userID {
			other = r.ReceiverID
		} else {
			other = r.SenderID
		}
		// Never return the current user as their own "friend".
		if other == 0 || other == userID {
			continue
		}
		if _, ok := seen[other]; ok {
			continue
		}
		seen[other] = struct{}{}
		ids = append(ids, other)
	}
	return ids, nil
}

// ListFriends loads accepted connections as user records.
func ListFriends(db *gorm.DB, userID uint) ([]models.User, error) {
	ids, err := ListFriendIDs(db, userID)
	if err != nil || len(ids) == 0 {
		return []models.User{}, err
	}

	var users []models.User
	if err := db.Where("id IN ? AND is_active = ? AND id <> ?", ids, true, userID).Find(&users).Error; err != nil {
		return nil, err
	}
	return users, nil
}
