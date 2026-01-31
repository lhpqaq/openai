package routes

import (
	"llm-api-manager/internal/handler"

	"github.com/gin-gonic/gin"
	"os"
	"path/filepath"
	"strings"
)

func SetupRoutes(r *gin.Engine) {
	// CORS中间件
	r.Use(func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE, PATCH")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	})

	// 静态文件服务 (Frontend)
	// 尝试检测 dist 目录 (支持从项目根目录或 backend 目录运行)
	distPath := "./dist"
	if _, err := os.Stat(distPath); err != nil {
		distPath = "../dist" // 尝试上级目录
	}

	if _, err := os.Stat(distPath); err == nil {
		r.Static("/assets", filepath.Join(distPath, "assets"))
		r.LoadHTMLFiles(filepath.Join(distPath, "index.html"))
		
		// 对所有非 API 路由，返回 index.html (SPA 支持)
		r.NoRoute(func(c *gin.Context) {
			if !strings.HasPrefix(c.Request.URL.Path, "/api") {
				c.HTML(200, "index.html", nil)
				return
			}
			c.JSON(404, gin.H{"error": "Not Found"})
		})
	}

	// API路由组
	api := r.Group("/api")
	{
		// 渠道管理
		channelHandler := handler.NewChannelHandler()
		channels := api.Group("/channels")
		{
			channels.POST("", channelHandler.CreateChannel)
			channels.GET("", channelHandler.GetChannels)
			channels.GET("/:id", channelHandler.GetChannel)
			channels.PUT("/:id", channelHandler.UpdateChannel)
			channels.DELETE("/:id", channelHandler.DeleteChannel)
			channels.POST("/:id/test", channelHandler.TestChannel)
			channels.POST("/:id/test-model", channelHandler.TestModel)
			channels.GET("/:id/models", channelHandler.FetchModels)
			channels.POST("/:id/models/import", channelHandler.ImportModels)
		}

		// 模型管理
		modelHandler := handler.NewModelHandler()
		models := api.Group("/models")
		{
			models.GET("", modelHandler.GetModels)
			models.POST("/batch", modelHandler.BatchUpdateModels)
			models.PUT("/:id", modelHandler.UpdateModel)
			models.DELETE("/:id", modelHandler.DeleteModel)
		}

		// API密钥管理
		apiKeyHandler := handler.NewAPIKeyHandler()
		apiKeys := api.Group("/apikeys")
		{
			apiKeys.POST("", apiKeyHandler.CreateAPIKey)
			apiKeys.GET("", apiKeyHandler.GetAPIKeys)
			apiKeys.GET("/:id", apiKeyHandler.GetAPIKey)
			apiKeys.PUT("/:id", apiKeyHandler.UpdateAPIKey)
			apiKeys.DELETE("/:id", apiKeyHandler.DeleteAPIKey)
			apiKeys.POST("/:id/test", apiKeyHandler.TestAPIKey)
		}

		// 模型映射
		mappingHandler := handler.NewModelMappingHandler()
		mappings := api.Group("/mappings")
		{
			mappings.POST("", mappingHandler.CreateMapping)
			mappings.GET("", mappingHandler.GetMappings)
			mappings.PUT("/:id", mappingHandler.UpdateMapping)
			mappings.DELETE("/:id", mappingHandler.DeleteMapping)
		}

		// 聊天和统计
		chatHandler := handler.NewChatHandler()
		chat := api.Group("/chat")
		{
			chat.POST("/completions", chatHandler.ChatCompletion)
		}

		// 统计和批量操作
		api.GET("/stats", chatHandler.GetStats)
		api.POST("/batch-test", chatHandler.BatchTest)
	}

	// 健康检查
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok"})
	})
}
