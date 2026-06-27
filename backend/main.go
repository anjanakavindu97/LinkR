package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/jmoiron/sqlx"
	"github.com/joho/godotenv"

	"linkr-backend/internal/api"
	"linkr-backend/internal/store"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("no .env file found, using environment variables")
	}

	cfg := loadConfig()

	db, err := sqlx.Connect("pgx", cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("failed to connect to postgres: %v", err)
	}
	defer db.Close()

	if err := store.Migrate(db); err != nil {
		log.Fatalf("failed to migrate schema: %v", err)
	}

	linkStore := store.NewStore(db, cfg.ClickQueueSize)
	linkStore.StartClickWorker()
	defer func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		linkStore.Shutdown(ctx)
	}()

	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:3000"},
		AllowMethods:     []string{"GET", "POST", "OPTIONS"},
		AllowHeaders:     []string{"Authorization", "Content-Type"},
		AllowCredentials: true,
	}))

	h := api.NewHandler(linkStore, cfg.JWTSecret, cfg.ServerHost)
	h.RegisterRoutes(r)

	srv := &http.Server{
		Addr:    cfg.ListenAddr,
		Handler: r,
	}

	go func() {
		log.Printf("backend listening on %s", cfg.ListenAddr)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("listen error: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("shutting down server")
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("server forced to shutdown: %v", err)
	}
}

func loadConfig() config {
	listenAddr := getEnv("LISTEN_ADDR", ":8080")
	databaseURL := os.Getenv("DATABASE_URL")
	// if databaseURL == "" {
	// 	databaseURL = "postgres://username:password@hostName:port/DatabaseName?sslmode=disable"
	// }
	jwtSecret := os.Getenv("JWT_SECRET")
	// if jwtSecret == "" {
	// 	jwtSecret = "your-secret"
	// }
	serverHost := getEnv("SERVER_HOST", "http://localhost:8080")

	queueSizeStr := getEnv("CLICK_QUEUE_SIZE", "1024")
	queueSize, err := strconv.Atoi(queueSizeStr)
	if err != nil {
		log.Fatalf("invalid CLICK_QUEUE_SIZE: %v", err)
	}

	return config{
		ListenAddr:     listenAddr,
		DatabaseURL:    databaseURL,
		JWTSecret:      jwtSecret,
		ServerHost:     serverHost,
		ClickQueueSize: queueSize,
	}
}

type config struct {
	ListenAddr     string
	DatabaseURL    string
	JWTSecret      string
	ServerHost     string
	ClickQueueSize int
}

func getEnv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
