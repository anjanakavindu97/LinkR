# Design Decisions

## Backend framework
I chose Gin for request routing because it is lightweight, idiomatic, and fast for an HTTP API. It also offers easy middleware composition for JWT auth and structured routing.

## Data model
Links and clicks are stored in separate tables with indexes on `clicks.link_code` and `clicks(link_code, clicked_at)` for efficient aggregation. This supports a high-volume redirect path while keeping analytics queries manageable.

## Async click recording
Redirects enqueue click writes to a bounded channel. If the queue is full, the code falls back to synchronous insert to avoid dropped redirects. This keeps the hot path fast while still writing clicks.

## Auth
A JWT-protected admin API secures creation, listing, and stats access.

## Frontend decisions
The frontend uses Next.js with client-side fetches for dashboard and create flows, plus a chart for daily clicks.
