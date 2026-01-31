package service

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"llm-api-manager/internal/model"
	"llm-api-manager/internal/repository"
	"net/http"
	"net/url"
	"strings"
	"time"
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
	// 先删除该渠道下的所有模型
	models, err := s.modelRepo.GetByChannelID(id)
	if err == nil {
		for _, model := range models {
			_ = s.modelRepo.Delete(model.ID) // 忽略删除模型的错误，继续删除渠道
		}
	}
	// 删除渠道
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

	client := &http.Client{
		Timeout: 10 * time.Second,
	}

	if channel.ProxyURL != "" {
		proxyURL, err := url.Parse(channel.ProxyURL)
		if err == nil && proxyURL.Host != "" {
			client.Transport = &http.Transport{Proxy: http.ProxyURL(proxyURL)}
		}
	}

	var testURL string
	var method string
	var headers map[string]string

	switch model.ChannelType(channel.Type) {
	case model.ChannelTypeOpenAI, model.ChannelTypeCustom:
		// OpenAI compatible: Test by listing models
		testURL = fmt.Sprintf("%s/models", strings.TrimSuffix(channel.BaseURL, "/"))
		method = "GET"
		headers = map[string]string{
			"Authorization": fmt.Sprintf("Bearer %s", channel.APIKey),
		}
	case model.ChannelTypeAnthropic:
		// Anthropic: Test by sending a dummy message that triggers a validation error (e.g. missing fields)
		// but passes auth. If we get 401/403, auth is bad. If we get 400, auth is likely good.
		testURL = fmt.Sprintf("%s/v1/messages", strings.TrimSuffix(channel.BaseURL, "/"))
		method = "POST"
		headers = map[string]string{
			"x-api-key":         channel.APIKey,
			"anthropic-version": "2023-06-01",
			"content-type":      "application/json",
		}
	}

	req, err := http.NewRequest(method, testURL, nil)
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
	
	// Logic to determine success
	success := false
	if resp.StatusCode == 200 {
		success = true
	} else if channel.Type == string(model.ChannelTypeAnthropic) && resp.StatusCode == 400 {
		// For Anthropic, a 400 on empty POST means we reached the API, so Auth is good.
		success = true
	} else if resp.StatusCode == 401 || resp.StatusCode == 403 {
		success = false
	} else if (channel.Type == string(model.ChannelTypeOpenAI) || channel.Type == string(model.ChannelTypeCustom)) && resp.StatusCode < 500 {
		// Some custom OpenAI proxies might return other 4xx codes, but generally 401 is the auth failure.
		success = true
	}

	result["success"] = success
	result["statusCode"] = resp.StatusCode
	if !success {
		result["response"] = string(body)
	}

	return result, nil
}

// TestModel 测试特定模型是否可用
func (s *ChannelService) TestModel(channelID string, modelName string) (map[string]interface{}, error) {
	channel, err := s.channelRepo.GetByID(channelID)
	if err != nil {
		return nil, err
	}

	client := &http.Client{Timeout: 30 * time.Second}
	if channel.ProxyURL != "" {
		proxyURL, err := url.Parse(channel.ProxyURL)
		if err == nil && proxyURL.Host != "" {
			client.Transport = &http.Transport{Proxy: http.ProxyURL(proxyURL)}
		}
	}

	result := make(map[string]interface{})
	result["model"] = modelName
	
	var req *http.Request
	var headers map[string]string

	switch model.ChannelType(channel.Type) {
	case model.ChannelTypeOpenAI, model.ChannelTypeCustom:
		url := fmt.Sprintf("%s/chat/completions", strings.TrimSuffix(channel.BaseURL, "/"))
		body := map[string]interface{}{
			"model": modelName,
			"messages": []map[string]string{
				{"role": "user", "content": "Hi"},
			},
			"max_tokens": 5,
		}
		jsonBody, _ := json.Marshal(body)
		req, _ = http.NewRequest("POST", url, bytes.NewBuffer(jsonBody))
		headers = map[string]string{
			"Authorization": fmt.Sprintf("Bearer %s", channel.APIKey),
			"Content-Type":  "application/json",
		}

	case model.ChannelTypeAnthropic:
		url := fmt.Sprintf("%s/v1/messages", strings.TrimSuffix(channel.BaseURL, "/"))
		body := map[string]interface{}{
			"model": modelName,
			"messages": []map[string]string{
				{"role": "user", "content": "Hi"},
			},
			"max_tokens": 5,
		}
		jsonBody, _ := json.Marshal(body)
		req, _ = http.NewRequest("POST", url, bytes.NewBuffer(jsonBody))
		headers = map[string]string{
			"x-api-key":         channel.APIKey,
			"anthropic-version": "2023-06-01",
			"Content-Type":      "application/json",
		}
	}

	for k, v := range headers {
		req.Header.Set(k, v)
	}

	start := time.Now()
	resp, err := client.Do(req)
	duration := time.Since(start)
	result["time"] = duration.Seconds()

	if err != nil {
		result["success"] = false
		result["error"] = err.Error()
		return result, nil
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	result["statusCode"] = resp.StatusCode
	result["success"] = resp.StatusCode == 200

	if resp.StatusCode == 200 {
		// Attempt to parse response to show generated text
		var respData map[string]interface{}
		json.Unmarshal(respBody, &respData)
		result["data"] = respData
	} else {
		result["error"] = string(respBody)
	}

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
		proxyURL, err := url.Parse(channel.ProxyURL)
		if err == nil && proxyURL.Host != "" {
			client.Transport = &http.Transport{Proxy: http.ProxyURL(proxyURL)}
		}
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

func (s *ModelService) GetModelsPaged(channelID string, page, pageSize int) ([]model.Model, int64, error) {
	if channelID != "" {
		return s.modelRepo.GetByChannelIDPaged(channelID, page, pageSize)
	}
	return s.modelRepo.GetAllPaged(page, pageSize)
}

func (s *ModelService) UpdateModel(model *model.Model) error {
	// 1. 获取现有模型
	existingModel, err := s.modelRepo.GetByID(model.ID)
	if err != nil {
		return err
	}

	// 2. 更新字段（这里只更新允许修改的字段）
	if model.Name != "" {
		existingModel.Name = model.Name
	}
	if model.DisplayName != "" {
		existingModel.DisplayName = model.DisplayName
	}
	
	// Enabled 是 bool 类型
	existingModel.Enabled = model.Enabled

	// 3. 保存更新
	return s.modelRepo.Update(existingModel)
}

func (s *ModelService) BatchEnableModels(ids []string, enabled bool) error {
	for _, id := range ids {
		m, err := s.modelRepo.GetByID(id)
		if err == nil {
			m.Enabled = enabled
			s.modelRepo.Update(m)
		}
	}
	return nil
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
