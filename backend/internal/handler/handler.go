package handler

import (
	"llm-api-manager/internal/model"
	"llm-api-manager/internal/service"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type ChannelHandler struct {
	service *service.ChannelService
}

func NewChannelHandler() *ChannelHandler {
	return &ChannelHandler{service: service.NewChannelService()}
}

// CreateChannel 创建渠道
func (h *ChannelHandler) CreateChannel(c *gin.Context) {
	var channel model.Channel
	if err := c.ShouldBindJSON(&channel); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.service.CreateChannel(&channel); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, channel)
}

// GetChannels 获取所有渠道
func (h *ChannelHandler) GetChannels(c *gin.Context) {
	channels, err := h.service.GetAllChannels()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, channels)
}

// GetChannel 获取单个渠道
func (h *ChannelHandler) GetChannel(c *gin.Context) {
	id := c.Param("id")
	channel, err := h.service.GetChannel(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Channel not found"})
		return
	}
	c.JSON(http.StatusOK, channel)
}

// UpdateChannel 更新渠道
func (h *ChannelHandler) UpdateChannel(c *gin.Context) {
	id := c.Param("id")
	var channel model.Channel
	if err := c.ShouldBindJSON(&channel); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	channel.ID = id
	if err := h.service.UpdateChannel(&channel); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, channel)
}

// DeleteChannel 删除渠道
func (h *ChannelHandler) DeleteChannel(c *gin.Context) {
	id := c.Param("id")
	if err := h.service.DeleteChannel(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Channel deleted successfully"})
}

// TestChannel 测试渠道
func (h *ChannelHandler) TestChannel(c *gin.Context) {
	id := c.Param("id")
	result, err := h.service.TestChannel(id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, result)
}

// TestModel 测试模型
func (h *ChannelHandler) TestModel(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Model string `json:"model"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := h.service.TestModel(id, req.Model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, result)
}

// FetchModels 获取渠道模型
func (h *ChannelHandler) FetchModels(c *gin.Context) {
	id := c.Param("id")
	models, err := h.service.FetchModels(id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"models": models})
}

// ImportModels 导入模型
func (h *ChannelHandler) ImportModels(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Models []string `json:"models"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.service.ImportModels(id, req.Models); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Models imported successfully"})
}

// ModelHandler 模型处理器
type ModelHandler struct {
	service *service.ModelService
}

func NewModelHandler() *ModelHandler {
	return &ModelHandler{service: service.NewModelService()}
}

// GetModels 获取所有模型
func (h *ModelHandler) GetModels(c *gin.Context) {
	channelID := c.Query("channelId")
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("pageSize", "10"))

	models, total, err := h.service.GetModelsPaged(channelID, page, pageSize)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"data":  models,
		"total": total,
		"page":  page,
	})
}

// UpdateModel 更新模型
func (h *ModelHandler) UpdateModel(c *gin.Context) {
	id := c.Param("id")
	var m model.Model
	if err := c.ShouldBindJSON(&m); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	m.ID = id
	if err := h.service.UpdateModel(&m); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, m)
}

// BatchUpdateModels 批量更新模型
func (h *ModelHandler) BatchUpdateModels(c *gin.Context) {
	var req struct {
		IDs     []string `json:"ids"`
		Enabled bool     `json:"enabled"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.service.BatchEnableModels(req.IDs, req.Enabled); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Models updated successfully"})
}

// DeleteModel 删除模型
func (h *ModelHandler) DeleteModel(c *gin.Context) {
	id := c.Param("id")
	if err := h.service.DeleteModel(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Model deleted successfully"})
}

// APIKeyHandler API密钥处理器
type APIKeyHandler struct {
	service *service.APIKeyService
}

func NewAPIKeyHandler() *APIKeyHandler {
	return &APIKeyHandler{service: service.NewAPIKeyService()}
}

// CreateAPIKey 创建API密钥
func (h *APIKeyHandler) CreateAPIKey(c *gin.Context) {
	var apiKey model.APIKey
	if err := c.ShouldBindJSON(&apiKey); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.service.CreateAPIKey(&apiKey); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, apiKey)
}

// GetAPIKeys 获取所有API密钥
func (h *APIKeyHandler) GetAPIKeys(c *gin.Context) {
	apiKeys, err := h.service.GetAllAPIKeys()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, apiKeys)
}

// GetAPIKey 获取单个API密钥
func (h *APIKeyHandler) GetAPIKey(c *gin.Context) {
	id := c.Param("id")
	apiKey, err := h.service.GetAPIKey(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "API key not found"})
		return
	}
	c.JSON(http.StatusOK, apiKey)
}

// UpdateAPIKey 更新API密钥
func (h *APIKeyHandler) UpdateAPIKey(c *gin.Context) {
	id := c.Param("id")
	var apiKey model.APIKey
	if err := c.ShouldBindJSON(&apiKey); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	apiKey.ID = id
	if err := h.service.UpdateAPIKey(&apiKey); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, apiKey)
}

// DeleteAPIKey 删除API密钥
func (h *APIKeyHandler) DeleteAPIKey(c *gin.Context) {
	id := c.Param("id")
	if err := h.service.DeleteAPIKey(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "API key deleted successfully"})
}

// TestAPIKey 测试API密钥
func (h *APIKeyHandler) TestAPIKey(c *gin.Context) {
	id := c.Param("id")
	result, err := h.service.TestAPIKey(id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, result)
}

// ModelMappingHandler 模型映射处理器
type ModelMappingHandler struct {
	service *service.ModelMappingService
}

func NewModelMappingHandler() *ModelMappingHandler {
	return &ModelMappingHandler{service: service.NewModelMappingService()}
}

// CreateMapping 创建模型映射
func (h *ModelMappingHandler) CreateMapping(c *gin.Context) {
	var mapping model.ModelMapping
	if err := c.ShouldBindJSON(&mapping); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.service.CreateMapping(&mapping); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, mapping)
}

// GetMappings 获取所有模型映射
func (h *ModelMappingHandler) GetMappings(c *gin.Context) {
	mappings, err := h.service.GetAllMappings()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, mappings)
}

// UpdateMapping 更新模型映射
func (h *ModelMappingHandler) UpdateMapping(c *gin.Context) {
	id := c.Param("id")
	var mapping model.ModelMapping
	if err := c.ShouldBindJSON(&mapping); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	mapping.ID = id
	if err := h.service.UpdateMapping(&mapping); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, mapping)
}

// DeleteMapping 删除模型映射
func (h *ModelMappingHandler) DeleteMapping(c *gin.Context) {
	id := c.Param("id")
	if err := h.service.DeleteMapping(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Mapping deleted successfully"})
}

// ChatHandler 对话处理器
type ChatHandler struct {
	channelService *service.ChannelService
	apiKeyService  *service.APIKeyService
	chatService    *service.ChatService
}

func NewChatHandler() *ChatHandler {
	return &ChatHandler{
		channelService: service.NewChannelService(),
		apiKeyService:  service.NewAPIKeyService(),
		chatService:    service.NewChatService(),
	}
}

// ChatCompletion 聊天完成接口
func (h *ChatHandler) ChatCompletion(c *gin.Context) {
	var req service.ChatRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// 这里可以添加对API密钥的验证逻辑
	// authKey := c.GetHeader("Authorization")
	// if authKey != "" { ... }

	content, err := h.chatService.ChatCompletion(&req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": content,
		"model":   req.Model,
	})
}

// GetStats 获取统计信息
func (h *ChatHandler) GetStats(c *gin.Context) {
	channels, _ := h.channelService.GetAllChannels()
	apiKeys, _ := h.apiKeyService.GetAllAPIKeys()

	stats := gin.H{
		"totalChannels": len(channels),
		"totalAPIKeys":  len(apiKeys),
		"enabledChannels": func() int {
			count := 0
			for _, c := range channels {
				if c.Enabled {
					count++
				}
			}
			return count
		}(),
	}

	c.JSON(http.StatusOK, stats)
}

// BatchTest 批量测试
func (h *ChatHandler) BatchTest(c *gin.Context) {
	var req struct {
		Type     string   `json:"type" binding:"required"` // channels, apikeys
		IDs      []string `json:"ids" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	results := []gin.H{}

	for _, id := range req.IDs {
		result := gin.H{"id": id}
		if req.Type == "channels" {
			r, err := h.channelService.TestChannel(id)
			if err != nil {
				result["success"] = false
				result["error"] = err.Error()
			} else {
				result = r
			}
		} else if req.Type == "apikeys" {
			r, err := h.apiKeyService.TestAPIKey(id)
			if err != nil {
				result["success"] = false
				result["error"] = err.Error()
			} else {
				result = r
			}
		}
		results = append(results, result)
	}

	c.JSON(http.StatusOK, gin.H{"results": results})
}