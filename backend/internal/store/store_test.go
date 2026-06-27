package store

import (
	"context"
	"os"
	"testing"

	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/jmoiron/sqlx"
)

func setupTestDB(t *testing.T) *sqlx.DB {
	dbURL := os.Getenv("TEST_DATABASE_URL")
	if dbURL == "" {
		dbURL = "postgres://postgres:postgres@localhost:5432/linkr_test?sslmode=disable"
	}
	db, err := sqlx.Connect("pgx", dbURL)
	if err != nil {
		t.Skipf("postgres unavailable: %v", err)
	}
	if _, err := db.Exec(`DROP TABLE IF EXISTS clicks; DROP TABLE IF EXISTS links;`); err != nil {
		t.Fatalf("cleanup: %v", err)
	}
	if err := Migrate(db); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	return db
}

func TestCreateLinkValidation(t *testing.T) {
	db := setupTestDB(t)
	if db != nil {
		defer db.Close()
	}
	s := NewStore(db, 16)

	_, err := s.CreateLink(context.Background(), "", "")
	if err != ErrTargetURLRequired {
		t.Fatalf("expected target URL required, got %v", err)
	}

	_, err = s.CreateLink(context.Background(), "example.com", "")
	if err != ErrInvalidURL {
		t.Fatalf("expected invalid url, got %v", err)
	}

	_, err = s.CreateLink(context.Background(), "https://example.com", "x")
	if err != ErrInvalidAlias {
		t.Fatalf("expected invalid alias, got %v", err)
	}
}

func TestIsValidURL(t *testing.T) {
	valid := []string{"http://example.com", "https://example.com/path"}
	invalid := []string{"example.com", "ftp://example.com", ""}

	for _, url := range valid {
		if !isValidURL(url) {
			t.Fatalf("expected valid url: %s", url)
		}
	}

	for _, url := range invalid {
		if isValidURL(url) {
			t.Fatalf("expected invalid url: %s", url)
		}
	}
}

func TestAsyncClickRecording(t *testing.T) {
	db := setupTestDB(t)
	defer db.Close()
	s := NewStore(db, 1)
	s.StartClickWorker()
	defer s.Shutdown(context.Background())

	link, err := s.CreateLink(context.Background(), "https://example.com", "testcode")
	if err != nil {
		t.Fatal(err)
	}
	if !s.RecordClick(link.Code) {
		t.Fatal("expected enqueue success")
	}
	// allow worker to flush
	s.Shutdown(context.Background())

	var count int
	if err := db.Get(&count, `SELECT COUNT(*) FROM clicks WHERE link_code = $1`, link.Code); err != nil {
		t.Fatal(err)
	}
	if count != 1 {
		t.Fatalf("expected 1 click, got %d", count)
	}
}
