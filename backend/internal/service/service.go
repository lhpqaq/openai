package service

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
	"llm-api-manager/internal/model"
	"llm-api-manager/internal/repository"
)

// ChannelService 渠道服务
type ChannelService struct {
	channelRepo *repository.ChannelRepository
	modelRepo   *repository.ModelRepository
}

func NewChannelService() *ChannelService {
	return &ChannelService{
		channelRepo: repository.NewChannelRepository(),
		modelRepo:   repository.NewModelRepository(),
	}
}

func (s *ChannelService) CreateChannel(channel *model.Channel) error {
	return s.channelRepo.Create(channel)
}

func (s *ChannelService) GetChannel(id string) (*model.Channel, error) {
	return s.channelRepo.GetByID(id)
}

func (s *ChannelService) GetAllChannels() ([]model.Channel, error) {
	return s.channelRepo.GetAll()
}

func (s *ChannelService) UpdateChannel(channel *model.Channel) error {
	return s.channelRepo.Update(channel)
}

func (s *ChannelService) DeleteChannel(id string) error {
	return s.channelRepo.Delete(id)
}

// TestChannel 测试渠道是否可用
func (s *ChannelService) TestChannel(channelID string) (map[string]interface{}, error) {
	channel, err := s.channelRepo.GetByID(channelID)
	if err != nil {
		return nil, err
	}

	result := make(map[string]interface{})
	result["channel"] = channel.Name
	result["baseUrl"] = channel.BaseURL

	// 测试连接
	client := &http.Client{
		Timeout: 10 * time.Second,
	}

	if channel.ProxyURL != "" {
		proxyURL, err := url.Parse(channel.ProxyURL)
		if err == nil {
			client.Transport = &http.Transport{Proxy: http.ProxyURL(proxyURL)}
		}
	}

	// 根据渠道类型构建测试请求
	var testURL string
	var headers map[string]string

	switch model.ChannelType(channel.Type) {
	case model.ChannelTypeOpenAI:
		testURL = fmt.Sprintf("%s/models", strings.TrimSuffix(channel.BaseURL, "/"))
		headers = map[string]string{
			"Authorization": fmt.Sprintf("Bearer %s", channel.APIKey),
		}
	case model.ChannelTypeAnthropic:
		testURL = fmt.Sprintf("%s/v1/messages", strings.TrimSuffix(channel.BaseURL, "/"))
		headers = map[string]string{
			"x-api-key": channel.APIKey,
			"anthropic-version": "2023-06-01",
		}
	default:
		testURL = channel.BaseURL
		headers = map[string]string{}
	}

	req, err := http.NewRequest("GET", testURL, nil)
	if err != nil {
		result["success"] = false
		result["error"] = err.Error()
		return result, nil
	}

	for k, v := range headers {
		req.Header.Set(k, v)
	}

	resp, err := client.Do(req)
	if err != nil {
		result["success"] = false
		result["error"] = err.Error()
		return result, nil
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	result["success"] = resp.StatusCode < 400
	result["statusCode"] = resp.StatusCode
	result["response"] = string(body)

	return result, nil
}

// FetchModels 从渠道获取可用模型列表
func (s *ChannelService) FetchModels(channelID string) ([]map[string]interface{}, error) {
	channel, err := s.channelRepo.GetByID(channelID)
	if err != nil {
		return nil, err
	}

	client := &http.Client{Timeout: 15 * time.Second}

	if channel.ProxyURL != "" {
		proxyURL, _ := url.Parse(channel.ProxyURL)
		client.Transport = &http.Transport{Proxy: http.ProxyURL(proxyURL)}
	}

	var models []map[string]interface{}

	switch model.ChannelType(channel.Type) {
	case model.ChannelTypeOpenAI:
		models, err = s.fetchOpenAIModels(client, channel)
	case model.ChannelTypeAnthropic:
		models, err = s.fetchAnthropicModels(client, channel)
	default:
		// 自定义渠道，尝试使用OpenAI格式
		models, err = s.fetchOpenAIModels(client, channel)
	}

	return models, err
}

func (s *ChannelService) fetchOpenAIModels(client *http.Client, channel *model.Channel) ([]map[string]interface{}, error) {
	url := fmt.Sprintf("%s/models", strings.TrimSuffix(channel.BaseURL, "/"))
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("Authorization", fmt.Sprintf("Bearer %s", channel.APIKey))

	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	var result map[string]interface{}
	json.Unmarshal(body, &result)

	models := []map[string]interface{}{}
	if data, ok := result["data"].([]interface{}); ok {
		for _, m := range data {
			if modelMap, ok := m.(map[string]interface{}); ok {
				models = append(models, modelMap)
			}
		}
	}

	return models, nil
}

func (s *ChannelService) fetchAnthropicModels(client *http.Client, channel *model.Channel) ([]map[string]interface{}, error) {
	// Anthropic不提供模型列表接口，返回已知模型
	models := []map[string]interface{}{
		{"id": "claude-3-opus-20240229", "object": "model", "owned_by": "anthropic"},
		{"id": "claude-3-sonnet-20240229", "object": "model", "owned_by": "anthropic"},
		{"id": "claude-3-haiku-20240307", "object": "model", "owned_by": "anthropic"},
		{"id": "claude-2.1", "object": "model", "owned_by": "anthropic"},
		{"id": "claude-2.0", "object": "model", "owned_by": "anthropic"},
	}
	return models, nil
}

// ImportModels 批量导入模型
func (s *ChannelService) ImportModels(channelID string, modelNames []string) error {
	// 1. 获取该渠道已有的模型
	existingModels, err := s.modelRepo.GetByChannelID(channelID)
	if err != nil {
		return err
	}

	// 2. 建立已有模型名称的Set
	existingModelSet := make(map[string]bool)
	for _, m := range existingModels {
		existingModelSet[m.Name] = true
	}

	// 3. 过滤出新模型
	var newModels []model.Model
	for _, name := range modelNames {
		// 如果该渠道下没有这个模型，则添加
		if !existingModelSet[name] {
			newModels = append(newModels, model.Model{
				ChannelID:   channelID,
				Name:        name,
				DisplayName: name,
				Enabled:     true,
			})
		}
	}

	// 4. 如果有新模型，则批量创建
	if len(newModels) > 0 {
		return s.modelRepo.BatchCreate(newModels)
	}
	
	return nil
}

// ModelService 模型服务
type ModelService struct {
	modelRepo *repository.ModelRepository
}

func NewModelService() *ModelService {
	return &ModelService{
		modelRepo: repository.NewModelRepository(),
	}
}

func (s *ModelService) GetModelsByChannel(channelID string) ([]model.Model, error) {
	return s.modelRepo.GetByChannelID(channelID)
}

func (s *ModelService) GetAllModels() ([]model.Model, error) {
	return s.modelRepo.GetAll()
}

func (s *ModelService) UpdateModel(model *model.Model) error {
	// 1. 获取现有模型
	existingModel, err := s.modelRepo.GetByID(model.ID)
	if err != nil {
		return err
	}

	// 2. 更新字段（这里只更新允许修改的字段）
	// 注意：前端传来的是 partial object，但 json binding 可能会让 string 字段变成空字符串
	// 如果需要支持部分更新，最好是在 handler 层解析成 map 或者在这里做非空判断
	// 这里假设前端传来的 Model 结构体中，如果 Name 是空字符串，则不更新 Name
	
	if model.Name != "" {
		existingModel.Name = model.Name
	}
	if model.DisplayName != "" {
		existingModel.DisplayName = model.DisplayName
	}
	
	// Enabled 是 bool 类型，无法通过零值判断是否更新（false 是有效值）
	// 这里直接使用传入的值，因为目前的业务逻辑 UpdateModel 主要是用来 toggle enabled
	existingModel.Enabled = model.Enabled

	// 3. 保存更新
	return s.modelRepo.Update(existingModel)
}

func (s *ModelService) DeleteModel(id string) error {
	return s.modelRepo.Delete(id)
}

// APIKeyService API密钥服务
type APIKeyService struct {
	apiKeyRepo *repository.APIKeyRepository
}

func NewAPIKeyService() *APIKeyService {
	return &APIKeyService{
		apiKeyRepo: repository.NewAPIKeyRepository(),
	}
}

func (s *APIKeyService) CreateAPIKey(apiKey *model.APIKey) error {
	return s.apiKeyRepo.Create(apiKey)
}

func (s *APIKeyService) GetAPIKey(id string) (*model.APIKey, error) {
	return s.apiKeyRepo.GetByID(id)
}

func (s *APIKeyService) GetAPIKeyByKey(key string) (*model.APIKey, error) {
	return s.apiKeyRepo.GetByKey(key)
}

func (s *APIKeyService) GetAllAPIKeys() ([]model.APIKey, error) {
	return s.apiKeyRepo.GetAll()
}

func (s *APIKeyService) UpdateAPIKey(apiKey *model.APIKey) error {
	return s.apiKeyRepo.Update(apiKey)
}

func (s *APIKeyService) DeleteAPIKey(id string) error {
	return s.apiKeyRepo.Delete(id)
}

// TestAPIKey 测试API密钥
func (s *APIKeyService) TestAPIKey(id string) (map[string]interface{}, error) {
	apiKey, err := s.apiKeyRepo.GetByID(id)
	if err != nil {
		return nil, err
	}

	result := make(map[string]interface{})
	result["name"] = apiKey.Name
	result["valid"] = true
	result["quota"] = apiKey.Quota
	result["usedQuota"] = apiKey.UsedQuota

	return result, nil
}

// ModelMappingService 模型映射服务
type ModelMappingService struct {
	mappingRepo *repository.ModelMappingRepository
}

func NewModelMappingService() *ModelMappingService {
	return &ModelMappingService{
		mappingRepo: repository.NewModelMappingRepository(),
	}
}

func (s *ModelMappingService) CreateMapping(mapping *model.ModelMapping) error {
	return s.mappingRepo.Create(mapping)
}

func (s *ModelMappingService) GetAllMappings() ([]model.ModelMapping, error) {
	return s.mappingRepo.GetAll()
}

func (s *ModelMappingService) UpdateMapping(mapping *model.ModelMapping) error {
	return s.mappingRepo.Update(mapping)
}

func (s *ModelMappingService) DeleteMapping(id string) error {
	return s.mappingRepo.Delete(id)
}

func (s *ModelMappingService) FindTargetChannel(sourceModel string) (*model.ModelMapping, error) {
	return s.mappingRepo.FindBySourceModel(sourceModel)
}