package ai

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const geminiModel = "gemini-2.0-flash"

type geminiRequest struct {
	Contents []geminiContent `json:"contents"`
}

type geminiContent struct {
	Role  string       `json:"role,omitempty"`
	Parts []geminiPart `json:"parts"`
}

type geminiPart struct {
	Text string `json:"text"`
}

type geminiResponse struct {
	Candidates []struct {
		Content struct {
			Parts []geminiPart `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error"`
}

// GenerateReply calls the Gemini API with optional conversation history.
func GenerateReply(apiKey, userMessage string, history [][2]string) (string, error) {
	apiKey = strings.TrimSpace(apiKey)
	if apiKey == "" {
		return "", fmt.Errorf("GEMINI_API_KEY is not configured")
	}

	contents := []geminiContent{
		{
			Role: "user",
			Parts: []geminiPart{{
				Text: "You are TalkFlow AI, a helpful and concise assistant in a real-time chat app. Keep replies friendly and under 500 words unless the user asks for more detail.",
			}},
		},
		{Role: "model", Parts: []geminiPart{{Text: "Understood. I'm TalkFlow AI, ready to help."}}},
	}

	for _, pair := range history {
		if pair[0] != "" {
			contents = append(contents, geminiContent{Role: "user", Parts: []geminiPart{{Text: pair[0]}}})
		}
		if pair[1] != "" {
			contents = append(contents, geminiContent{Role: "model", Parts: []geminiPart{{Text: pair[1]}}})
		}
	}

	contents = append(contents, geminiContent{
		Role:  "user",
		Parts: []geminiPart{{Text: userMessage}},
	})

	body, err := json.Marshal(geminiRequest{Contents: contents})
	if err != nil {
		return "", err
	}

	url := fmt.Sprintf(
		"https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s",
		geminiModel,
		apiKey,
	)

	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 60 * time.Second}
	res, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()

	raw, err := io.ReadAll(res.Body)
	if err != nil {
		return "", err
	}

	var parsed geminiResponse
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return "", fmt.Errorf("gemini parse error: %w (body: %s)", err, truncate(string(raw), 200))
	}

	if parsed.Error != nil && parsed.Error.Message != "" {
		return "", fmt.Errorf("gemini api: %s", parsed.Error.Message)
	}

	if res.StatusCode >= 400 {
		return "", fmt.Errorf("gemini http %d: %s", res.StatusCode, truncate(string(raw), 300))
	}

	if len(parsed.Candidates) == 0 || len(parsed.Candidates[0].Content.Parts) == 0 {
		return "", fmt.Errorf("gemini returned no candidates")
	}

	reply := strings.TrimSpace(parsed.Candidates[0].Content.Parts[0].Text)
	if reply == "" {
		return "", fmt.Errorf("gemini returned empty text")
	}
	return reply, nil
}

func truncate(s string, max int) string {
	if len(s) <= max {
		return s
	}
	return s[:max] + "..."
}
