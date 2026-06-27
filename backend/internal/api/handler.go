package api

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"

	"linkr-backend/internal/store"
)

type Handler struct {
	store      *store.Store
	jwtSecret  []byte
	serverHost string
}

func NewHandler(store *store.Store, jwtSecret, serverHost string) *Handler {
	return &Handler{store: store, jwtSecret: []byte(jwtSecret), serverHost: serverHost}
}

func (h *Handler) RegisterRoutes(r *gin.Engine) {
	r.GET("/:code", h.redirect)

	api := r.Group("/api")
	api.POST("/login", h.login)
	secured := api.Group("/links")
	secured.Use(h.authMiddleware())
	secured.POST("", h.createLink)
	secured.GET("", h.listLinks)
	secured.GET("/:code/stats", h.linkStats)
}

func (h *Handler) respondError(c *gin.Context, status int, err error) {
	c.JSON(status, gin.H{"error": err.Error()})
}

func (h *Handler) login(c *gin.Context) {
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := c.BindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, err)
		return
	}
	if req.Username != "admin" || req.Password != "password" {
		h.respondError(c, http.StatusUnauthorized, errors.New("invalid credentials"))
		return
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{"sub": "admin"})
	signed, err := token.SignedString(h.jwtSecret)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"token": signed})
}

func (h *Handler) authMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		auth := c.GetHeader("Authorization")
		if auth == "" || !strings.HasPrefix(auth, "Bearer ") {
			h.respondError(c, http.StatusUnauthorized, store.ErrInvalidURL)
			c.Abort()
			return
		}
		tokenString := strings.TrimPrefix(auth, "Bearer ")
		_, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
			if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, errors.New("unexpected signing method")
			}
			return h.jwtSecret, nil
		})
		if err != nil {
			h.respondError(c, http.StatusUnauthorized, err)
			c.Abort()
			return
		}
		c.Next()
	}
}

func (h *Handler) createLink(c *gin.Context) {
	var req struct {
		TargetURL string `json:"target_url"`
		Alias     string `json:"alias"`
	}
	if err := c.BindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, err)
		return
	}
	link, err := h.store.CreateLink(c.Request.Context(), req.TargetURL, req.Alias)
	if err != nil {
		status := http.StatusBadRequest
		if err == store.ErrLinkExists {
			status = http.StatusConflict
		}
		h.respondError(c, status, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"link": link, "short_url": h.serverHost + "/" + link.Code})
}

func (h *Handler) listLinks(c *gin.Context) {
	limit := 20
	offset := 0
	if q := c.Query("limit"); q != "" {
		if parsed, err := strconv.Atoi(q); err == nil && parsed > 0 && parsed <= 100 {
			limit = parsed
		}
	}
	if q := c.Query("offset"); q != "" {
		if parsed, err := strconv.Atoi(q); err == nil && parsed >= 0 {
			offset = parsed
		}
	}
	items, err := h.store.ListLinks(c.Request.Context(), limit, offset)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"links": items})
}

func (h *Handler) linkStats(c *gin.Context) {
	code := c.Param("code")
	stats, err := h.store.GetStats(c.Request.Context(), code)
	if err != nil {
		if strings.Contains(err.Error(), "no rows") {
			h.respondError(c, http.StatusNotFound, err)
			return
		}
		h.respondError(c, http.StatusInternalServerError, err)
		return
	}
	c.JSON(http.StatusOK, stats)
}

func (h *Handler) redirect(c *gin.Context) {
	code := c.Param("code")
	link, err := h.store.GetLink(c.Request.Context(), code)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
		return
	}
	if !h.store.RecordClick(code) {
		// if queue is full, fallback to synchronous write
		_ = h.store.WriteClick(c.Request.Context(), code)
	}
	c.Redirect(http.StatusFound, link.TargetURL)
}
