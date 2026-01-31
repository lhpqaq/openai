# LLM API Manager API 文档

## 1. API 概述

LLM API Manager 提供RESTful API接口，支持渠道管理、模型管理、API密钥管理、模型映射和在线对话功能。

### 1.1 基本信息

- **Base URL**: `http://localhost:8080/api`
- **Content-Type**: `application/json`
- **认证方式**: API Key (在请求头中传递)

### 1.2 通用响应格式

**成功响应**:
```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```

**错误响应**:
```json
{
  "code": 400,
  "message": "error message",
  "error": "detailed error info"
}
```

### 1.3 状态码

| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 400 | 请求参数错误 |
| 401 | 未授权 |
| 403 | 禁止访问 |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |

## 2. 渠道管理 API

### 2.1 创建渠道

**请求**:
```
POST /api/channels
```

**请求体**:
```json
{
  "name": "OpenAI Official",
  "type": "openai",
  "baseUrl": "https://api.openai.com/v1",
  "apiKey": "sk-xxxxxxxxxxxxxxxx",
  "proxyUrl": "",
  "enabled": true,
  "remark": "OpenAI官方渠道",
  "priority": 10
}
```

**字段说明**:
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | 是 | 渠道名称 |
| type | string | 是 | 渠道类型: openai, anthropic, custom |
| baseUrl | string | 是 | API基础地址 |
| apiKey | string | 是 | API密钥 |
| proxyUrl | string | 否 | 代理地址 |
| enabled | boolean | 否 | 是否启用 |
| remark | string | 否 | 备注信息 |
| priority | int | 否 | 优先级，默认0 |

**响应**:
```json
{
  "id": "uuid",
  "name": "OpenAI Official",
  "type": "openai",
  "baseUrl": "https://api.openai.com/v1",
  "apiKey": "sk-xxxxxxxx",
  "proxyUrl": "",
  "enabled": true,
  "remark": "OpenAI官方渠道",
  "priority": 10,
  "createdAt": "2026-01-31T12:00:00Z",
  "updatedAt": "2026-01-31T12:00:00Z"
}
```

### 2.2 获取所有渠道

**请求**:
```
GET /api/channels
```

**响应**:
```json
[
  {
    "id": "uuid",
    "name": "OpenAI Official",
    "type": "openai",
    "baseUrl": "https://api.openai.com/v1",
    "enabled": true,
    "models": []
  }
]
```

### 2.3 获取单个渠道

**请求**:
```
GET /api/channels/{id}
```

**响应**: 同上

### 2.4 更新渠道

**请求**:
```
PUT /api/channels/{id}
```

**请求体**: 同创建渠道

**响应**: 同创建渠道

### 2.5 删除渠道

**请求**:
```
DELETE /api/channels/{id}
```

**响应**:
```json
{
  "message": "Channel deleted successfully"
}
```

### 2.6 测试渠道

**请求**:
```
POST /api/channels/{id}/test
```

**响应**:
```json
{
  "success": true,
  "channel": "OpenAI Official",
  "baseUrl": "https://api.openai.com/v1",
  "statusCode": 200,
  "response": "{\"data\": [...]}"
}
```

### 2.7 获取渠道模型列表

**请求**:
```
GET /api/channels/{id}/models
```

**响应**:
```json
{
  "models": [
    {
      "id": "gpt-4",
      "object": "model",
      "owned_by": "openai"
    },
    {
      "id": "gpt-3.5-turbo",
      "object": "model",
      "owned_by": "openai"
    }
  ]
}
```

### 2.8 导入模型

**请求**:
```
POST /api/channels/{id}/models/import
```

**请求体**:
```json
{
  "models": ["gpt-4", "gpt-3.5-turbo", "gpt-4-turbo-preview"]
}
```

**响应**:
```json
{
  "message": "Models imported successfully"
}
```

## 3. 模型管理 API

### 3.1 获取模型列表

**请求**:
```
GET /api/models?channelId={channelId}
```

**查询参数**:
- `channelId` (可选): 筛选指定渠道的模型

**响应**:
```json
[
  {
    "id": "uuid",
    "channelId": "channel-uuid",
    "name": "gpt-4",
    "displayName": "GPT-4",
    "enabled": true,
    "createdAt": "2026-01-31T12:00:00Z"
  }
]
```

### 3.2 更新模型

**请求**:
```
PUT /api/models/{id}
```

**请求体**:
```json
{
  "displayName": "GPT-4 (Updated)",
  "enabled": false
}
```

**响应**:
```json
{
  "id": "uuid",
  "channelId": "channel-uuid",
  "name": "gpt-4",
  "displayName": "GPT-4 (Updated)",
  "enabled": false
}
```

### 3.3 删除模型

**请求**:
```
DELETE /api/models/{id}
```

**响应**:
```json
{
  "message": "Model deleted successfully"
}
```

## 4. API密钥管理 API

### 4.1 创建API密钥

**请求**:
```
POST /api/apikeys
```

**请求体**:
```json
{
  "key": "sk-custom-xxxxxxxxxxxxxxxx",
  "name": "Test API Key",
  "remark": "用于测试的API密钥",
  "enabled": true,
  "quota": 1000000,
  "models": "[\"gpt-4\", \"gpt-3.5-turbo\"]"
}
```

**字段说明**:
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| key | string | 是 | API密钥值 |
| name | string | 是 | 密钥名称 |
| remark | string | 否 | 备注信息 |
| enabled | boolean | 否 | 是否启用 |
| quota | int | 否 | 配额，0表示无限制 |
| models | string | 否 | 允许的模型列表(JSON数组) |

**响应**:
```json
{
  "id": "uuid",
  "key": "sk-custom-xxxxxxxxxxxxxxxx",
  "name": "Test API Key",
  "remark": "用于测试的API密钥",
  "enabled": true,
  "quota": 1000000,
  "usedQuota": 0,
  "models": "[\"gpt-4\", \"gpt-3.5-turbo\"]",
  "createdAt": "2026-01-31T12:00:00Z"
}
```

### 4.2 获取API密钥列表

**请求**:
```
GET /api/apikeys
```

**响应**:
```json
[
  {
    "id": "uuid",
    "key": "sk-custom-xxxxxxxx",
    "name": "Test API Key",
    "enabled": true,
    "quota": 1000000,
    "usedQuota": 0
  }
]
```

### 4.3 获取单个API密钥

**请求**:
```
GET /api/apikeys/{id}
```

**响应**: 同上

### 4.4 更新API密钥

**请求**:
```
PUT /api/apikeys/{id}
```

**请求体**:
```json
{
  "name": "Updated API Key",
  "quota": 2000000,
  "enabled": false
}
```

**响应**: 同创建API密钥

### 4.5 删除API密钥

**请求**:
```
DELETE /api/apikeys/{id}
```

**响应**:
```json
{
  "message": "API key deleted successfully"
}
```

### 4.6 测试API密钥

**请求**:
```
POST /api/apikeys/{id}/test
```

**响应**:
```json
{
  "name": "Test API Key",
  "valid": true,
  "quota": 1000000,
  "usedQuota": 0
}
```

## 5. 模型映射 API

### 5.1 创建模型映射

**请求**:
```
POST /api/mappings
```

**请求体**:
```json
{
  "sourceModel": "gpt-4",
  "targetChannel": "channel-uuid",
  "targetModel": "gpt-4-turbo-preview",
  "priority": 10,
  "enabled": true
}
```

**字段说明**:
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| sourceModel | string | 是 | 源模型名称 |
| targetChannel | string | 是 | 目标渠道ID |
| targetModel | string | 是 | 目标模型名称 |
| priority | int | 否 | 优先级，默认0 |
| enabled | boolean | 否 | 是否启用 |

**响应**:
```json
{
  "id": "uuid",
  "sourceModel": "gpt-4",
  "targetChannel": "channel-uuid",
  "targetModel": "gpt-4-turbo-preview",
  "priority": 10,
  "enabled": true,
  "createdAt": "2026-01-31T12:00:00Z"
}
```

### 5.2 获取模型映射列表

**请求**:
```
GET /api/mappings
```

**响应**:
```json
[
  {
    "id": "uuid",
    "sourceModel": "gpt-4",
    "targetChannel": "channel-uuid",
    "targetModel": "gpt-4-turbo-preview",
    "priority": 10,
    "enabled": true,
    "channel": {
      "id": "channel-uuid",
      "name": "OpenAI Official"
    }
  }
]
```

### 5.3 更新模型映射

**请求**:
```
PUT /api/mappings/{id}
```

**请求体**:
```json
{
  "priority": 20,
  "enabled": false
}
```

**响应**: 同创建模型映射

### 5.4 删除模型映射

**请求**:
```
DELETE /api/mappings/{id}
```

**响应**:
```json
{
  "message": "Mapping deleted successfully"
}
```

## 6. 聊天和统计 API

### 6.1 聊天完成

**请求**:
```
POST /api/chat/completions
```

**请求头**:
```
Authorization: Bearer {api_key}
```

**请求体**:
```json
{
  "model": "gpt-4",
  "messages": [
    {
      "role": "system",
      "content": "You are a helpful assistant."
    },
    {
      "role": "user",
      "content": "Hello, how are you?"
    }
  ],
  "stream": false
}
```

**字段说明**:
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| model | string | 是 | 模型名称 |
| messages | array | 是 | 消息数组 |
| messages[].role | string | 是 | 角色: system, user, assistant |
| messages[].content | string | 是 | 消息内容 |
| stream | boolean | 否 | 是否流式输出，默认false |

**响应**:
```json
{
  "id": "chatcmpl-uuid",
  "object": "chat.completion",
  "created": 1677652288,
  "model": "gpt-4",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "I'm doing well, thank you for asking!"
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 20,
    "completion_tokens": 10,
    "total_tokens": 30
  }
}
```

### 6.2 获取统计信息

**请求**:
```
GET /api/stats
```

**响应**:
```json
{
  "totalChannels": 5,
  "totalAPIKeys": 10,
  "enabledChannels": 3
}
```

### 6.3 批量测试

**请求**:
```
POST /api/batch-test
```

**请求体**:
```json
{
  "type": "channels",
  "ids": ["channel-uuid-1", "channel-uuid-2"]
}
```

**字段说明**:
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| type | string | 是 | 测试类型: channels, apikeys |
| ids | array | 是 | 要测试的ID列表 |

**响应**:
```json
{
  "results": [
    {
      "id": "channel-uuid-1",
      "success": true,
      "channel": "OpenAI Official",
      "statusCode": 200
    },
    {
      "id": "channel-uuid-2",
      "success": false,
      "error": "Connection timeout"
    }
  ]
}
```

## 7. 健康检查

**请求**:
```
GET /health
```

**响应**:
```json
{
  "status": "ok"
}
```

## 8. 错误处理

### 8.1 错误响应格式

```json
{
  "code": 400,
  "message": "Invalid request parameter",
  "error": "Field 'name' is required"
}
```

### 8.2 常见错误代码

| 错误代码 | 说明 |
|----------|------|
| INVALID_PARAM | 请求参数无效 |
| CHANNEL_NOT_FOUND | 渠道不存在 |
| API_KEY_INVALID | API密钥无效 |
| QUOTA_EXCEEDED | 配额已超限 |
| CHANNEL_DISABLED | 渠道已禁用 |
| MODEL_NOT_FOUND | 模型不存在 |
| CONNECTION_ERROR | 连接错误 |
| TIMEOUT_ERROR | 请求超时 |

## 9. 使用示例

### 9.1 创建渠道并发起对话

```bash
# 1. 创建OpenAI渠道
curl -X POST http://localhost:8080/api/channels \
  -H "Content-Type: application/json" \
  -d '{
    "name": "OpenAI Official",
    "type": "openai",
    "baseUrl": "https://api.openai.com/v1",
    "apiKey": "sk-xxxxxxxxxxxx",
    "enabled": true
  }'

# 2. 获取模型列表
curl http://localhost:8080/api/channels/{channelId}/models

# 3. 导入模型
curl -X POST http://localhost:8080/api/channels/{channelId}/models/import \
  -H "Content-Type: application/json" \
  -d '{
    "models": ["gpt-4", "gpt-3.5-turbo"]
  }'

# 4. 发起对话
curl -X POST http://localhost:8080/api/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-xxxxxx" \
  -d '{
    "model": "gpt-4",
    "messages": [
      {"role": "user", "content": "Hello!"}
    ]
  }'
```

### 9.2 使用模型映射

```bash
# 创建模型映射：将gpt-4请求路由到gpt-4-turbo
curl -X POST http://localhost:8080/api/mappings \
  -H "Content-Type: application/json" \
  -d '{
    "sourceModel": "gpt-4",
    "targetChannel": "channel-uuid",
    "targetModel": "gpt-4-turbo-preview",
    "priority": 10
  }'

# 使用映射：请求gpt-4会自动路由到gpt-4-turbo
curl -X POST http://localhost:8080/api/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-xxxxxx" \
  -d '{
    "model": "gpt-4",
    "messages": [
      {"role": "user", "content": "Hello!"}
    ]
  }'
```

## 10. SDK示例

### 10.1 JavaScript/TypeScript

```typescript
class LLMApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  async createChannel(channel: any) {
    const response = await fetch(`${this.baseURL}/api/channels`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(channel)
    });
    return response.json();
  }

  async chatCompletion(apiKey: string, model: string, messages: any[]) {
    const response = await fetch(`${this.baseURL}/api/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({ model, messages, stream: false })
    });
    return response.json();
  }
}

// 使用示例
const client = new LLMApiClient('http://localhost:8080');

// 创建渠道
const channel = await client.createChannel({
  name: 'OpenAI',
  type: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: 'sk-xxxxxx'
});

// 发起对话
const result = await client.chatCompletion(
  'sk-xxxxxx',
  'gpt-4',
  [{ role: 'user', content: 'Hello!' }]
);
```

### 10.2 Python

```python
import requests

class LLMApiClient:
    def __init__(self, base_url):
        self.base_url = base_url

    def create_channel(self, channel_data):
        response = requests.post(
            f"{self.base_url}/api/channels",
            json=channel_data
        )
        return response.json()

    def chat_completion(self, api_key, model, messages):
        response = requests.post(
            f"{self.base_url}/api/chat/completions",
            headers={
                'Content-Type': 'application/json',
                'Authorization': f'Bearer {api_key}'
            },
            json={
                'model': model,
                'messages': messages,
                'stream': False
            }
        )
        return response.json()

# 使用示例
client = LLMApiClient('http://localhost:8080')

# 创建渠道
channel = client.create_channel({
    'name': 'OpenAI',
    'type': 'openai',
    'baseUrl': 'https://api.openai.com/v1',
    'apiKey': 'sk-xxxxxx'
})

# 发起对话
result = client.chat_completion(
    'sk-xxxxxx',
    'gpt-4',
    [{'role': 'user', 'content': 'Hello!'}]
)
```

---

**文档版本**: v1.0  
**最后更新**: 2026-01-31  
**维护者**: LLM API Manager Team
