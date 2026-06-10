package mail

import (
	"crypto/tls"
	"fmt"
	"log"
	"net"
	"net/smtp"
	"strings"

	"chatbot-backend/internal/config"
)

// SendTest sends a minimal HTML test message using the configured SMTP settings.
func SendTest(cfg config.Config, toEmail string) error {
	if !cfg.SMTPConfigured() {
		return fmt.Errorf("missing SMTP environment variables (SMTP_HOST=%q SMTP_PORT=%q SMTP_USER set=%t SMTP_PASS set=%t)",
			cfg.SMTPHost, cfg.SMTPPort, cfg.SMTPUser != "", cfg.SMTPPass != "")
	}

	from := cfg.SMTPFrom
	if from == "" {
		from = cfg.SMTPUser
	}

	subject := "TalkFlow SMTP test"
	body := `<p>This is a test email from your TalkFlow Go backend. If you received this, SMTP is configured correctly.</p>`
	msg := buildMIMEMessage(from, toEmail, subject, body)

	return sendMail(cfg.SMTPHost, cfg.SMTPPort, cfg.SMTPUser, cfg.SMTPPass, from, toEmail, []byte(msg))
}

// SendInvitation sends the B2B onboarding email. Uses STARTTLS on port 587 (Gmail, etc.).
func SendInvitation(cfg config.Config, toEmail, username, setupURL string) error {
	if !cfg.SMTPConfigured() {
		log.Printf("[SMTP not configured] Invitation for %s (%s): %s", username, toEmail, setupURL)
		return fmt.Errorf("missing SMTP environment variables")
	}

	from := cfg.SMTPFrom
	if from == "" {
		from = cfg.SMTPUser
	}

	subject := "TalkFlow Invitation - Set up your account"
	body := buildInvitationHTML(username, setupURL)
	msg := buildMIMEMessage(from, toEmail, subject, body)

	return sendMail(cfg.SMTPHost, cfg.SMTPPort, cfg.SMTPUser, cfg.SMTPPass, from, toEmail, []byte(msg))
}

func sendMail(host, port, user, pass, from, to string, msg []byte) error {
	if host == "" || port == "" || user == "" || pass == "" {
		return fmt.Errorf("missing SMTP environment variables")
	}

	addr := net.JoinHostPort(host, port)
	auth := smtp.PlainAuth("", user, pass, host)
	envelopeFrom := extractEnvelopeAddress(from, user)

	port = strings.TrimSpace(port)

	// Port 587 (and 25): explicit STARTTLS — required for Gmail / most providers
	if port == "587" || port == "25" {
		return sendWithSTARTTLS(addr, host, auth, envelopeFrom, to, msg)
	}

	// Port 465: implicit TLS
	if port == "465" {
		return sendWithSMTPS(addr, host, auth, envelopeFrom, to, msg)
	}

	// Fallback
	return smtp.SendMail(addr, auth, envelopeFrom, []string{to}, msg)
}

func sendWithSTARTTLS(addr, serverName string, auth smtp.Auth, from, to string, msg []byte) error {
	client, err := smtp.Dial(addr)
	if err != nil {
		return fmt.Errorf("smtp dial: %w", err)
	}
	defer client.Close()

	if ok, _ := client.Extension("STARTTLS"); ok {
		if err = client.StartTLS(&tls.Config{ServerName: serverName}); err != nil {
			return fmt.Errorf("starttls: %w", err)
		}
	} else {
		return fmt.Errorf("server does not support STARTTLS on %s", addr)
	}

	if auth != nil {
		if ok, _ := client.Extension("AUTH"); !ok {
			return fmt.Errorf("server does not support AUTH")
		}
		if err = client.Auth(auth); err != nil {
			return fmt.Errorf("smtp auth: %w", err)
		}
	}

	if err = client.Mail(from); err != nil {
		return fmt.Errorf("mail from: %w", err)
	}
	if err = client.Rcpt(to); err != nil {
		return fmt.Errorf("rcpt to: %w", err)
	}

	w, err := client.Data()
	if err != nil {
		return fmt.Errorf("data: %w", err)
	}
	if _, err = w.Write(msg); err != nil {
		return fmt.Errorf("write body: %w", err)
	}
	if err = w.Close(); err != nil {
		return fmt.Errorf("close data: %w", err)
	}
	return client.Quit()
}

func sendWithSMTPS(addr, serverName string, auth smtp.Auth, from, to string, msg []byte) error {
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		host = serverName
	}

	tlsConn, err := tls.Dial("tcp", addr, &tls.Config{ServerName: host})
	if err != nil {
		return fmt.Errorf("tls dial: %w", err)
	}

	client, err := smtp.NewClient(tlsConn, host)
	if err != nil {
		return fmt.Errorf("smtp client: %w", err)
	}
	defer client.Close()

	if auth != nil {
		if err = client.Auth(auth); err != nil {
			return fmt.Errorf("smtp auth: %w", err)
		}
	}
	if err = client.Mail(from); err != nil {
		return fmt.Errorf("mail from: %w", err)
	}
	if err = client.Rcpt(to); err != nil {
		return fmt.Errorf("rcpt to: %w", err)
	}

	w, err := client.Data()
	if err != nil {
		return fmt.Errorf("data: %w", err)
	}
	if _, err = w.Write(msg); err != nil {
		return fmt.Errorf("write body: %w", err)
	}
	if err = w.Close(); err != nil {
		return fmt.Errorf("close data: %w", err)
	}
	return client.Quit()
}

func extractEnvelopeAddress(fromHeader, fallback string) string {
	fromHeader = strings.TrimSpace(fromHeader)
	if strings.Contains(fromHeader, "<") && strings.Contains(fromHeader, ">") {
		start := strings.Index(fromHeader, "<")
		end := strings.Index(fromHeader, ">")
		if end > start {
			return strings.TrimSpace(fromHeader[start+1 : end])
		}
	}
	if fromHeader != "" {
		return fromHeader
	}
	return fallback
}

func buildMIMEMessage(from, to, subject, htmlBody string) string {
	var b strings.Builder
	b.WriteString(fmt.Sprintf("From: %s\r\n", from))
	b.WriteString(fmt.Sprintf("To: %s\r\n", to))
	b.WriteString(fmt.Sprintf("Subject: %s\r\n", subject))
	b.WriteString("MIME-Version: 1.0\r\n")
	b.WriteString("Content-Type: text/html; charset=UTF-8\r\n")
	b.WriteString("\r\n")
	b.WriteString(htmlBody)
	return b.String()
}

func buildInvitationHTML(username, setupURL string) string {
	return fmt.Sprintf(`<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;">
  <table width="100%%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(79,70,229,0.12);">
        <tr><td style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:28px 32px;">
          <h1 style="margin:0;color:#ffffff;font-size:22px;">TalkFlow Workspace</h1>
          <p style="margin:8px 0 0;color:#e0e7ff;font-size:14px;">Secure B2B messaging</p>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 12px;color:#0f172a;font-size:16px;">Hello <strong>%s</strong>,</p>
          <p style="margin:0 0 20px;color:#475569;font-size:15px;line-height:1.6;">
            You have been invited to join your organization's TalkFlow workspace. Complete your account setup by creating a password. This link expires in <strong>24 hours</strong>.
          </p>
          <p style="margin:0 0 28px;text-align:center;">
            <a href="%s" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:600;font-size:15px;">Set up your password</a>
          </p>
          <p style="margin:0;color:#94a3b8;font-size:12px;line-height:1.5;">If the button does not work, copy this link:<br><span style="color:#6366f1;word-break:break-all;">%s</span></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`, username, setupURL, setupURL)
}
