package store

import "time"

type Link struct {
	Code      string    `db:"code" json:"code"`
	TargetURL string    `db:"target_url" json:"target_url"`
	CreatedAt time.Time `db:"created_at" json:"created_at"`
	Custom    bool      `db:"custom" json:"custom"`
}

type LinkListItem struct {
	Code        string    `db:"code" json:"code"`
	TargetURL   string    `db:"target_url" json:"target_url"`
	TotalClicks int       `db:"total_clicks" json:"total_clicks"`
	CreatedAt   time.Time `db:"created_at" json:"created_at"`
}

type DailyCount struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

type LinkStats struct {
	Code        string       `json:"code"`
	TargetURL   string       `json:"target_url"`
	TotalClicks int          `json:"total_clicks"`
	Daily       []DailyCount `json:"daily"`
}
