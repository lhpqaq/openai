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

type ChatService struct {
	channelRepo *repository.ChannelRepository
	mappingRepo *repository.ModelMappingRepository
	modelRepo   *repository.ModelRepository
}

func NewChatService() *ChatService {
	return &ChatService{
		channelRepo: repository.NewChannelRepository(),
		mappingRepo: repository.NewModelMappingRepository(),
		modelRepo:   repository.NewModelRepository(),
	}
}

type ChatRequest struct {
	Model    string          `json:"model"`
	Messages []model.ChatMessage `json:"messages"`
	Stream   bool            `json:"stream"`
}

func (s *ChatService) ChatCompletion(req *ChatRequest) (string, error) {
	var targetChannel *model.Channel
	var targetModelName string

	// 1. 检查模型映射
	mapping, err := s.mappingRepo.FindBySourceModel(req.Model)
	if err == nil && mapping != nil {
		targetChannel, err = s.channelRepo.GetByID(mapping.TargetChannel)
		if err != nil {
			return "", fmt.Errorf("failed to get target channel for mapping: %v", err)
		}
		targetModelName = mapping.TargetModel
	} else {
		// 2. 如果没有映射，尝试直接根据模型名称查找频道
		// 这里简单处理：查找拥有该模型的第一个启用渠道
		models, err := s.modelRepo.GetAll()
		if err != nil {
			return "", fmt.Errorf("failed to get models: %v", err)
		}

		for _, m := range models {
			if m.Name == req.Model && m.Enabled {
				targetChannel, err = s.channelRepo.GetByID(m.ChannelID)
				if err == nil && targetChannel.Enabled {
					targetModelName = m.Name
					break
				}
			}
		}
	}

	if targetChannel == nil {
		return "", fmt.Errorf("no available channel found for model: %s", req.Model)
	}

	// 3. 调用目标渠道
	return s.callUpstream(targetChannel, targetModelName, req.Messages)
}

func (s *ChatService) callUpstream(channel *model.Channel, modelName string, messages []model.ChatMessage) (string, error) {
	client := &http.Client{Timeout: 60 * time.Second}
	if channel.ProxyURL != "" {
		proxyURL, err := url.Parse(channel.ProxyURL)
		if err == nil && proxyURL.Host != "" {
			client.Transport = &http.Transport{Proxy: http.ProxyURL(proxyURL)}
		}
	}

	var upstreamURL string
	var upstreamReqBody interface{}
	var headers = make(map[string]string)

	switch model.ChannelType(channel.Type) {
	case model.ChannelTypeOpenAI, model.ChannelTypeCustom:
		upstreamURL = fmt.Sprintf("%s/chat/completions", strings.TrimSuffix(channel.BaseURL, "/"))
		headers["Authorization"] = fmt.Sprintf("Bearer %s", channel.APIKey)
		headers["Content-Type"] = "application/json"

		msgs := []map[string]string{}
		for _, m := range messages {
			msgs = append(msgs, map[string]string{
				"role":    m.Role,
				"content": m.Content,
			})
		}
		upstreamReqBody = map[string]interface{}{
			"model":    modelName,
			"messages": msgs,
			"stream":   false,
		}

	case model.ChannelTypeAnthropic:
		upstreamURL = fmt.Sprintf("%s/v1/messages", strings.TrimSuffix(channel.BaseURL, "/"))
		headers["x-api-key"] = channel.APIKey
		headers["anthropic-version"] = "2023-06-01"
		headers["Content-Type"] = "application/json"

		msgs := []map[string]string{}
		for _, m := range messages {
			if m.Role == "system" {
				continue // Anthropic uses a separate field for system prompt
			}
			msgs = append(msgs, map[string]string{
				"role":    m.Role,
				"content": m.Content,
			})
		}
		
		body := map[string]interface{}{
			"model":     modelName,
			"messages":  msgs,
			"max_tokens": 4096,
		}
		// Extract system message if present
		for _, m := range messages {
			if m.Role == "system" {
				body["system"] = m.Content
				break
			}
		}
		upstreamReqBody = body

	default:
		return "", fmt.Errorf("unsupported channel type: %s", channel.Type)
	}

	jsonData, _ := json.Marshal(upstreamReqBody)
	req, _ := http.NewRequest("POST", upstreamURL, bytes.NewBuffer(jsonData))
	for k, v := range headers {
		req.Header.Set(k, v)
	}

	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("upstream error (status %d): %s", resp.StatusCode, string(body))
	}

	// 解析响应
	var assistantMessage string
	switch model.ChannelType(channel.Type) {
	case model.ChannelTypeOpenAI, model.ChannelTypeCustom:
		var res struct {
			Choices []struct {
				Message struct {
					Content string `json:"content"`
				} `json:"message"`
			} `json:"choices"`
		}
		json.Unmarshal(body, &res)
		if len(res.Choices) > 0 {
			assistantMessage = res.Choices[0].Message.Content
		}
	case model.ChannelTypeAnthropic:
		var res struct {
			Content []struct {
				Text string `json:"text"`
			} `json:"content"`
		}
		json.Unmarshal(body, &res)
		if len(res.Content) > 0 {
			assistantMessage = res.Content[0].Text
		}
	}

	if assistantMessage == "" {
		return "", fmt.Errorf("failed to parse upstream response: %s", string(body))
	}

	return assistantMessage, nil
}
