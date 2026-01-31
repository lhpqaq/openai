package config

import (
	"os"
	"path/filepath"

	"github.com/joho/godotenv"
)

type Config struct {
	ServerPort  string
	DBPath      string
	Environment string
}

func Load() (*Config, error) {
	// 加载.env文件 (如果存在)
	_ = godotenv.Load()

	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		dbPath = getDefaultDBPath()
	}

	return &Config{
		ServerPort:  getEnv("SERVER_PORT", "8080"),
		DBPath:      dbPath,
		Environment: getEnv("ENVIRONMENT", "development"),
	}, nil
}

func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

func getDefaultDBPath() string {
	configDir, err := os.UserConfigDir()
	if err != nil {
		// Fallback to local data directory if getting user config dir fails
		return "./data/llm-api.db"
	}

	// macOS: ~/Library/Application Support/llm-api-manager
	// Windows: %APPDATA%/llm-api-manager
	// Linux: ~/.config/llm-api-manager
	appDir := filepath.Join(configDir, "llm-api-manager")
	
	// Ensure directory exists
	if err := os.MkdirAll(appDir, 0755); err != nil {
		return "./data/llm-api.db"
	}

	return filepath.Join(appDir, "llm-api.db")
}