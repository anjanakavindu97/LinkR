package store

import (
	"context"
	"sync"
)

type ClickWriter interface {
	WriteClick(ctx context.Context, code string) error
}

type ClickQueue struct {
	writer ClickWriter
	ch     chan string
	wg     sync.WaitGroup
}

func NewClickQueue(writer ClickWriter, buffer int) *ClickQueue {
	return &ClickQueue{writer: writer, ch: make(chan string, buffer)}
}

func (q *ClickQueue) Start() {
	q.wg.Add(1)
	go func() {
		defer q.wg.Done()
		for code := range q.ch {
			_ = q.writer.WriteClick(context.Background(), code)
		}
	}()
}

func (q *ClickQueue) Send(code string) bool {
	select {
	case q.ch <- code:
		return true
	default:
		return false
	}
}

func (q *ClickQueue) Close() {
	close(q.ch)
	q.wg.Wait()
}
