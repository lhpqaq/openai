package repository

import (
	"llm-api-manager/internal/config"
	"llm-api-manager/internal/model"
	"os"
	"path/filepath"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

// InitDB 初始化数据库连接
func InitDB(cfg *config.Config) error {
	// 确保数据目录存在
	dbDir := filepath.Dir(cfg.DBPath)
	if err := os.MkdirAll(dbDir, 0755); err != nil {
		return err
	}

	var err error
	DB, err = gorm.Open(sqlite.Open(cfg.DBPath), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
	})
	if err != nil {
		return err
	}

	// 自动迁移数据表
	err = DB.AutoMigrate(
		&model.Channel{},
		&model.Model{},
		&model.ModelMapping{},
		&model.APIKey{},
		&model.ChatMessage{},
	)
	if err != nil {
		return err
	}

	return nil
}

// ChannelRepository 渠道仓库
type ChannelRepository struct {
	db *gorm.DB
}

func NewChannelRepository() *ChannelRepository {
	return &ChannelRepository{db: DB}
}

func (r *ChannelRepository) Create(channel *model.Channel) error {
	return r.db.Create(channel).Error
}

func (r *ChannelRepository) GetByID(id string) (*model.Channel, error) {
	var channel model.Channel
	err := r.db.Preload("Models").First(&channel, "id = ?", id).Error
	return &channel, err
}

func (r *ChannelRepository) GetAll() ([]model.Channel, error) {
	var channels []model.Channel
	err := r.db.Preload("Models").Find(&channels).Error
	return channels, err
}

func (r *ChannelRepository) Update(channel *model.Channel) error {
	return r.db.Save(channel).Error
}

func (r *ChannelRepository) Delete(id string) error {
	return r.db.Delete(&model.Channel{}, "id = ?", id).Error
}

func (r *ChannelRepository) GetEnabled() ([]model.Channel, error) {
	var channels []model.Channel
	err := r.db.Where("enabled = ?", true).Preload("Models").Find(&channels).Error
	return channels, err
}

// ModelRepository 模型仓库
type ModelRepository struct {
	db *gorm.DB
}

func NewModelRepository() *ModelRepository {
	return &ModelRepository{db: DB}
}

func (r *ModelRepository) Create(model *model.Model) error {
	return r.db.Create(model).Error
}

func (r *ModelRepository) GetByID(id string) (*model.Model, error) {
	var m model.Model
	err := r.db.Preload("Channel").First(&m, "id = ?", id).Error
	return &m, err
}

func (r *ModelRepository) GetByChannelID(channelID string) ([]model.Model, error) {
	var models []model.Model
	err := r.db.Where("channel_id = ?", channelID).Find(&models).Error
	return models, err
}

func (r *ModelRepository) GetByChannelIDPaged(channelID string, page, pageSize int) ([]model.Model, int64, error) {
	var models []model.Model
	var total int64
	db := r.db.Where("channel_id = ?", channelID)
	db.Model(&model.Model{}).Count(&total)
	err := db.Preload("Channel").Offset((page - 1) * pageSize).Limit(pageSize).Find(&models).Error
	return models, total, err
}

func (r *ModelRepository) GetAll() ([]model.Model, error) {
	var models []model.Model
	err := r.db.Preload("Channel").Find(&models).Error
	return models, err
}

func (r *ModelRepository) GetAllPaged(page, pageSize int) ([]model.Model, int64, error) {
	var models []model.Model
	var total int64
	r.db.Model(&model.Model{}).Count(&total)
	err := r.db.Preload("Channel").Offset((page - 1) * pageSize).Limit(pageSize).Find(&models).Error
	return models, total, err
}

func (r *ModelRepository) Update(model *model.Model) error {
	return r.db.Save(model).Error
}

func (r *ModelRepository) Delete(id string) error {
	return r.db.Delete(&model.Model{}, "id = ?", id).Error
}

func (r *ModelRepository) BatchCreate(models []model.Model) error {
	return r.db.Create(&models).Error
}

// ModelMappingRepository 模型映射仓库
type ModelMappingRepository struct {
	db *gorm.DB
}

func NewModelMappingRepository() *ModelMappingRepository {
	return &ModelMappingRepository{db: DB}
}

func (r *ModelMappingRepository) Create(mapping *model.ModelMapping) error {
	return r.db.Create(mapping).Error
}

func (r *ModelMappingRepository) GetByID(id string) (*model.ModelMapping, error) {
	var mapping model.ModelMapping
	err := r.db.Preload("Channel").First(&mapping, "id = ?", id).Error
	return &mapping, err
}

func (r *ModelMappingRepository) GetAll() ([]model.ModelMapping, error) {
	var mappings []model.ModelMapping
	err := r.db.Preload("Channel").Order("priority DESC").Find(&mappings).Error
	return mappings, err
}

func (r *ModelMappingRepository) Update(mapping *model.ModelMapping) error {
	return r.db.Save(mapping).Error
}

func (r *ModelMappingRepository) Delete(id string) error {
	return r.db.Delete(&model.ModelMapping{}, "id = ?", id).Error
}

func (r *ModelMappingRepository) FindBySourceModel(sourceModel string) (*model.ModelMapping, error) {
	var mapping model.ModelMapping
	err := r.db.Where("source_model = ? AND enabled = ?", sourceModel, true).
		Preload("Channel").
		Order("priority DESC").
		First(&mapping).Error
	return &mapping, err
}

// APIKeyRepository API密钥仓库
type APIKeyRepository struct {
	db *gorm.DB
}

func NewAPIKeyRepository() *APIKeyRepository {
	return &APIKeyRepository{db: DB}
}

func (r *APIKeyRepository) Create(apiKey *model.APIKey) error {
	return r.db.Create(apiKey).Error
}

func (r *APIKeyRepository) GetByID(id string) (*model.APIKey, error) {
	var apiKey model.APIKey
	err := r.db.First(&apiKey, "id = ?", id).Error
	return &apiKey, err
}

func (r *APIKeyRepository) GetByKey(key string) (*model.APIKey, error) {
	var apiKey model.APIKey
	err := r.db.First(&apiKey, "key = ?", key).Error
	return &apiKey, err
}

func (r *APIKeyRepository) GetAll() ([]model.APIKey, error) {
	var apiKeys []model.APIKey
	err := r.db.Find(&apiKeys).Error
	return apiKeys, err
}

func (r *APIKeyRepository) Update(apiKey *model.APIKey) error {
	return r.db.Save(apiKey).Error
}

func (r *APIKeyRepository) Delete(id string) error {
	return r.db.Delete(&model.APIKey{}, "id = ?", id).Error
}

func (r *APIKeyRepository) UpdateUsedQuota(id string, tokens int) error {
	return r.db.Model(&model.APIKey{}).
		Where("id = ?", id).
		UpdateColumn("used_quota", gorm.Expr("used_quota + ?", tokens)).
		Error
}

// MessageRepository 消息仓库
type MessageRepository struct {
	db *gorm.DB
}

func NewMessageRepository() *MessageRepository {
	return &MessageRepository{db: DB}
}

func (r *MessageRepository) Create(message *model.ChatMessage) error {
	return r.db.Create(message).Error
}

func (r *MessageRepository) GetBySessionID(sessionID string) ([]model.ChatMessage, error) {
	var messages []model.ChatMessage
	err := r.db.Where("session_id = ?", sessionID).Order("created_at ASC").Find(&messages).Error
	return messages, err
}