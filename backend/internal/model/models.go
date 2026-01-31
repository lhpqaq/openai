package model

import (
	"time"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// Channel 渠道模型
type Channel struct {
	ID          string         `json:"id" gorm:"primaryKey;type:varchar(36)"`
	Name        string         `json:"name" gorm:"type:varchar(255);not null;index"`
	Type        string         `json:"type" gorm:"type:varchar(50);not null"` // openai, anthropic, custom
	BaseURL     string         `json:"baseUrl" gorm:"type:text"`
	APIKey      string         `json:"apiKey" gorm:"type:text"`
	ProxyURL    string         `json:"proxyUrl" gorm:"type:text"`
	Enabled     bool           `json:"enabled" gorm:"default:true"`
	Remark      string         `json:"remark" gorm:"type:text"`
	Priority    int            `json:"priority" gorm:"default:0"` // 优先级，数字越大越高
	Models      []Model        `json:"models" gorm:"foreignKey:ChannelID"`
	CreatedAt   time.Time      `json:"createdAt"`
	UpdatedAt   time.Time      `json:"updatedAt"`
	DeletedAt   *time.Time     `json:"deletedAt,omitempty" gorm:"index"`
}

// BeforeCreate 创建前生成UUID
func (c *Channel) BeforeCreate(tx *gorm.DB) error {
	if c.ID == "" {
		c.ID = uuid.New().String()
	}
	return nil
}

// Model 模型定义
type Model struct {
	ID          string     `json:"id" gorm:"primaryKey;type:varchar(36)"`
	ChannelID   string     `json:"channelId" gorm:"type:varchar(36);index;not null"`
	Name        string     `json:"name" gorm:"type:varchar(255);not null"`       // 模型名称
	DisplayName string     `json:"displayName" gorm:"type:varchar(255)"`         // 显示名称
	Enabled     bool       `json:"enabled" gorm:"default:true"`
	Channel     *Channel   `json:"channel,omitempty" gorm:"foreignKey:ChannelID"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
	DeletedAt   *time.Time `json:"deletedAt,omitempty" gorm:"index"`
}

// BeforeCreate 创建前生成UUID
func (m *Model) BeforeCreate(tx *gorm.DB) error {
	if m.ID == "" {
		m.ID = uuid.New().String()
	}
	return nil
}

// ModelMapping 模型映射
type ModelMapping struct {
	ID            string     `json:"id" gorm:"primaryKey;type:varchar(36)"`
	SourceModel   string     `json:"sourceModel" gorm:"type:varchar(255);not null;index"` // 源模型名称
	TargetChannel string     `json:"targetChannel" gorm:"type:varchar(36);index"`          // 目标渠道ID
	TargetModel   string     `json:"targetModel" gorm:"type:varchar(255)"`                  // 目标模型名称
	Priority      int        `json:"priority" gorm:"default:0"`                             // 优先级
	Enabled       bool       `json:"enabled" gorm:"default:true"`
	Channel       *Channel   `json:"channel,omitempty" gorm:"foreignKey:TargetChannel"`
	CreatedAt     time.Time  `json:"createdAt"`
	UpdatedAt     time.Time  `json:"updatedAt"`
	DeletedAt     *time.Time `json:"deletedAt,omitempty" gorm:"index"`
}

// BeforeCreate 创建前生成UUID
func (mm *ModelMapping) BeforeCreate(tx *gorm.DB) error {
	if mm.ID == "" {
		mm.ID = uuid.New().String()
	}
	return nil
}

// APIKey API密钥管理
type APIKey struct {
	ID          string     `json:"id" gorm:"primaryKey;type:varchar(36)"`
	Key         string     `json:"key" gorm:"type:text;not null;uniqueIndex"`
	Name        string     `json:"name" gorm:"type:varchar(255);not null"`
	Remark      string     `json:"remark" gorm:"type:text"`
	Enabled     bool       `json:"enabled" gorm:"default:true"`
	Quota       int64      `json:"quota" gorm:"default:0"`       // 配额
	UsedQuota   int64      `json:"usedQuota" gorm:"default:0"`   // 已使用
	Models      string     `json:"models" gorm:"type:text"`      // 允许的模型列表，JSON数组
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
	LastUsedAt  *time.Time `json:"lastUsedAt"`
	DeletedAt   *time.Time `json:"deletedAt,omitempty" gorm:"index"`
}

// BeforeCreate 创建前生成UUID
func (ak *APIKey) BeforeCreate(tx *gorm.DB) error {
	if ak.ID == "" {
		ak.ID = uuid.New().String()
	}
	return nil
}

// ChatMessage 聊天消息
type ChatMessage struct {
	ID          string     `json:"id" gorm:"primaryKey;type:varchar(36)"`
	SessionID   string     `json:"sessionId" gorm:"type:varchar(36);index;not null"`
	Role        string     `json:"role" gorm:"type:varchar(20);not null"` // user, assistant, system
	Content     string     `json:"content" gorm:"type:text;not null"`
	ChannelID   string     `json:"channelId" gorm:"type:varchar(36)"`
	Model       string     `json:"model" gorm:"type:varchar(255)"`
	Tokens      int        `json:"tokens" gorm:"default:0"`
	CreatedAt   time.Time  `json:"createdAt"`
	DeletedAt   *time.Time `json:"deletedAt,omitempty" gorm:"index"`
}

// BeforeCreate 创建前生成UUID
func (cm *ChatMessage) BeforeCreate(tx *gorm.DB) error {
	if cm.ID == "" {
		cm.ID = uuid.New().String()
	}
	return nil
}

// ChannelType 渠道类型枚举
type ChannelType string

const (
	ChannelTypeOpenAI    ChannelType = "openai"
	ChannelTypeAnthropic ChannelType = "anthropic"
	ChannelTypeCustom    ChannelType = "custom"
)

// PresetChannels 预置渠道配置
var PresetChannels = map[ChannelType]string{
	ChannelTypeOpenAI:    "https://api.openai.com/v1",
	ChannelTypeAnthropic: "https://api.anthropic.com",
}