package store

import (
	"context"
	"errors"
	"fmt"
	"math/rand"
	"regexp"
	"strings"
	"time"

	"github.com/jmoiron/sqlx"
)

var (
	ErrLinkExists        = errors.New("link code already exists")
	ErrTargetURLRequired = errors.New("target_url is required")
	ErrInvalidURL        = errors.New("invalid target_url")
	ErrInvalidAlias      = errors.New("invalid alias")
)

const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

var aliasRegex = regexp.MustCompile(`^[a-zA-Z0-9_-]{4,32}$`)

func init() {
	rand.Seed(time.Now().UnixNano())
}

type Store struct {
	db    *sqlx.DB
	queue *ClickQueue
}

func NewStore(db *sqlx.DB, queueSize int) *Store {
	s := &Store{db: db}
	s.queue = NewClickQueue(s, queueSize)
	return s
}

func (s *Store) StartClickWorker() {
	s.queue.Start()
}

func (s *Store) Shutdown(ctx context.Context) {
	s.queue.Close()
}

func Migrate(db *sqlx.DB) error {
	queries := []string{
		`CREATE TABLE IF NOT EXISTS links (
			code text PRIMARY KEY,
			target_url text NOT NULL,
			created_at timestamptz NOT NULL DEFAULT now(),
			custom boolean NOT NULL DEFAULT false
		);`,
		`CREATE TABLE IF NOT EXISTS clicks (
			id bigserial PRIMARY KEY,
			link_code text NOT NULL REFERENCES links(code) ON DELETE CASCADE,
			clicked_at timestamptz NOT NULL DEFAULT now()
		);`,
		`CREATE INDEX IF NOT EXISTS idx_clicks_link_code ON clicks(link_code);`,
		`CREATE INDEX IF NOT EXISTS idx_clicks_link_code_clicked_at ON clicks(link_code, clicked_at);`,
	}
	for _, q := range queries {
		if _, err := db.Exec(q); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) CreateLink(ctx context.Context, targetURL, alias string) (*Link, error) {
	targetURL = strings.TrimSpace(targetURL)
	if targetURL == "" {
		return nil, ErrTargetURLRequired
	}
	if !isValidURL(targetURL) {
		return nil, ErrInvalidURL
	}
	var code string
	var custom bool
	if alias != "" {
		if !aliasRegex.MatchString(alias) {
			return nil, ErrInvalidAlias
		}
		code = alias
		custom = true
	} else {
		for i := 0; i < 5; i++ {
			code = generateCode(8)
			if !s.linkExists(ctx, code) {
				break
			}
		}
		if code == "" || s.linkExists(ctx, code) {
			return nil, fmt.Errorf("failed to generate unique code")
		}
	}

	nx, err := s.db.NamedExecContext(ctx, `INSERT INTO links (code, target_url, custom) VALUES (:code, :target_url, :custom)`, map[string]interface{}{
		"code":       code,
		"target_url": targetURL,
		"custom":     custom,
	})
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") {
			return nil, ErrLinkExists
		}
		return nil, err
	}
	if rows, err := nx.RowsAffected(); err == nil && rows == 0 {
		return nil, errors.New("no rows inserted")
	}
	return &Link{Code: code, TargetURL: targetURL, CreatedAt: time.Now(), Custom: custom}, nil
}

func (s *Store) GetLink(ctx context.Context, code string) (*Link, error) {
	var link Link
	if err := s.db.GetContext(ctx, &link, `SELECT code, target_url, created_at, custom FROM links WHERE code = $1`, code); err != nil {
		return nil, err
	}
	return &link, nil
}

func (s *Store) ListLinks(ctx context.Context, limit, offset int) ([]LinkListItem, error) {
	items := []LinkListItem{}
	query := `SELECT l.code, l.target_url, l.created_at, COALESCE(c.count, 0) AS total_clicks
		FROM links l
		LEFT JOIN (
			SELECT link_code, COUNT(*) AS count
			FROM clicks
			GROUP BY link_code
		) c ON c.link_code = l.code
		ORDER BY l.created_at DESC
		LIMIT $1 OFFSET $2`
	if err := s.db.SelectContext(ctx, &items, query, limit, offset); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) GetStats(ctx context.Context, code string) (*LinkStats, error) {
	link, err := s.GetLink(ctx, code)
	if err != nil {
		return nil, err
	}
	var daily []DailyCount
	if err := s.db.SelectContext(ctx, &daily, `SELECT to_char(clicked_at::date, 'YYYY-MM-DD') AS date, COUNT(*) AS count
		FROM clicks WHERE link_code = $1 GROUP BY clicked_at::date ORDER BY date DESC LIMIT 30`, code); err != nil {
		return nil, err
	}
	var total int
	if err := s.db.GetContext(ctx, &total, `SELECT COUNT(*) FROM clicks WHERE link_code = $1`, code); err != nil {
		return nil, err
	}
	return &LinkStats{Code: link.Code, TargetURL: link.TargetURL, TotalClicks: total, Daily: daily}, nil
}

func (s *Store) WriteClick(ctx context.Context, code string) error {
	_, err := s.db.ExecContext(ctx, `INSERT INTO clicks (link_code) VALUES ($1)`, code)
	return err
}

func (s *Store) RecordClick(code string) bool {
	return s.queue.Send(code)
}

func (s *Store) linkExists(ctx context.Context, code string) bool {
	var exists bool
	if err := s.db.GetContext(ctx, &exists, `SELECT EXISTS(SELECT 1 FROM links WHERE code = $1)`, code); err != nil {
		return false
	}
	return exists
}

func generateCode(length int) string {
	var sb strings.Builder
	for i := 0; i < length; i++ {
		sb.WriteByte(alphabet[rand.Intn(len(alphabet))])
	}
	return sb.String()
}

func isValidURL(raw string) bool {
	if strings.HasPrefix(raw, "http://") || strings.HasPrefix(raw, "https://") {
		return true
	}
	return false
}
