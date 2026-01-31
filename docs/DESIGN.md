# LLM API Manager 设计文档

## 1. 项目概述

LLM API Manager 是一个轻量级的大模型API密钥管理平台，参考 [QuantumNous/new-api](https://github.com/QuantumNous/new-api) 项目架构设计。该平台提供统一的管理界面，支持多个大模型服务商的API密钥管理、渠道配置、模型映射和在线对话功能。

### 1.1 设计目标

- **高扩展性**: 支持灵活添加新的渠道和模型类型
- **易用性**: 提供直观的Web界面，简化操作流程
- **可靠性**: 完善的错误处理和测试机制
- **统一性**: 提供统一的API访问入口和路由策略

### 1.2 核心功能

1. **渠道管理**: 管理多个大模型服务商的访问渠道
2. **模型管理**: 自动发现和管理可用模型
3. **API密钥管理**: 安全存储和测试API密钥
4. **模型映射**: 配置模型间的映射关系
5. **统一网关**: 提供统一的访问入口
6. **在线对话**: 直接在前端进行模型测试和对话

## 2. 系统架构

### 2.1 整体架构图

```
┌─────────────────────────────────────────────────────────────┐
│                         前端应用                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │  渠道管理  │  │ 模型管理  │  │ API密钥  │  │ 在线对话  │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │
└───────────────────────┬─────────────────────────────────────┘
                        │ HTTP/REST API
┌───────────────────────┴─────────────────────────────────────┐
│                      后端服务                          │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                   路由层                      │  │
│  └─────────────────────────┬────────────────────────────┘  │
│                           │                                  │
│  ┌────────────────┬───────┴────────┬────────────────────┐  │
│  │   Handler层    │   Service层    │   Repository层     │  │
│  │  (请求处理)     │  (业务逻辑)    │   (数据访问)       │  │
│  └───────┬────────┴────────┬───────┴─────────┬──────────┘  │
│          │                 │                  │              │
│  ┌───────▼─────────────────▼──────────────────▼──────────┐  │
│  │                    Model层               │  │
│  │    (Channel, Model, APIKey, Mapping, Message)          │  │
│  └──────────────────────────┬─────────────────────────────┘  │
│                             │                                  │
│  ┌──────────────────────────▼─────────────────────────────┐  │
│  │                 SQLite 数据库                            │  │
│  └─────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────┘
```

### 2.2 分层设计

#### 2.2.1 表现层
- **技术栈**: React 18 + TypeScript + Tailwind CSS
- **职责**: 用户界面展示、用户交互、HTTP请求
- **特点**: 响应式设计、实时更新、美观界面

#### 2.2.2 网关层
- **技术栈**: Gin Web Framework
- **职责**: 路由分发、请求验证、CORS处理
- **特点**: RESTful API设计、统一的响应格式

#### 2.2.3 业务逻辑层
- **技术栈**: Go语言 + 接口定义
- **职责**: 
  - 渠道管理和测试
  - 模型自动发现和导入
  - API密钥验证和配额管理
  - 模型映射逻辑
  - 聊天会话管理

#### 2.2.4 数据访问层
- **技术栈**: GORM + SQLite
- **职责**: 
  - 数据库CRUD操作
  - 事务管理
  - 查询优化

#### 2.2.5 数据层
- **技术**: SQLite
- **数据存储**: 
  - 渠道信息
  - 模型信息
  - API密钥
  - 模型映射关系
  - 聊天历史

## 3. 数据库设计

### 3.1 数据库表结构

#### 3.1.1 Channel（渠道表）
```sql
CREATE TABLE channels (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,      -- openai, anthropic, custom
    base_url TEXT,
    api_key TEXT,
    proxy_url TEXT,
    enabled BOOLEAN DEFAULT TRUE,
    remark TEXT,
    priority INTEGER DEFAULT 0,
    created_at DATETIME,
    updated_at DATETIME,
    deleted_at DATETIME
);

CREATE INDEX idx_channels_enabled ON channels(enabled);
```

**字段说明**:
- `id`: 全局唯一标识符 (UUID)
- `type`: 渠道类型，支持预置类型和自定义类型
- `base_url`: API基础地址
- `api_key`: 加密存储的API密钥
- `proxy_url`: 代理服务器地址
- `enabled`: 启用状态
- `priority`: 优先级，数字越大优先级越高

#### 3.1.2 Model（模型表）
```sql
CREATE TABLE models (
    id VARCHAR(36) PRIMARY KEY,
    channel_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    display_name VARCHAR(255),
    enabled BOOLEAN DEFAULT TRUE,
    created_at DATETIME,
    updated_at DATETIME,
    deleted_at DATETIME,
    FOREIGN KEY (channel_id) REFERENCES channels(id)
);

CREATE INDEX idx_models_channel ON models(channel_id);
```

**字段说明**:
- `channel_id`: 所属渠道ID
- `name`: 模型标准名称
- `display_name`: 模型显示名称
- `enabled`: 是否启用该模型

#### 3.1.3 APIKey（API密钥表）
```sql
CREATE TABLE api_keys (
    id VARCHAR(36) PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    remark TEXT,
    enabled BOOLEAN DEFAULT TRUE,
    quota BIGINT DEFAULT 0,
    used_quota BIGINT DEFAULT 0,
    models TEXT,                       -- JSON数组
    created_at DATETIME,
    updated_at DATETIME,
    last_used_at DATETIME,
    deleted_at DATETIME
);

CREATE INDEX idx_api_keys_key ON api_keys(key);
```

**字段说明**:
- `key`: API密钥值（加密存储）
- `quota`: 配额限制（0表示无限制）
- `used_quota`: 已使用配额
- `models`: 允许使用的模型列表

#### 3.1.4 ModelMapping（模型映射表）
```sql
CREATE TABLE model_mappings (
    id VARCHAR(36) PRIMARY KEY,
    source_model VARCHAR(255) NOT NULL,
    target_channel VARCHAR(36),
    target_model VARCHAR(255),
    priority INTEGER DEFAULT 0,
    enabled BOOLEAN DEFAULT TRUE,
    created_at DATETIME,
    updated_at DATETIME,
    deleted_at DATETIME,
    FOREIGN KEY (target_channel) REFERENCES channels(id)
);

CREATE INDEX idx_mappings_source ON model_mappings(source_model);
CREATE INDEX idx_mappings_channel ON model_mappings(target_channel);
```

**字段说明**:
- `source_model`: 源模型名称（请求的模型）
- `target_channel`: 目标渠道ID
- `target_model`: 目标模型名称（实际调用的模型）
- `priority`: 优先级，用于多路由选择

#### 3.1.5 ChatMessage（聊天消息表）
```sql
CREATE TABLE chat_messages (
    id VARCHAR(36) PRIMARY KEY,
    session_id VARCHAR(36) NOT NULL,
    role VARCHAR(20) NOT NULL,        -- user, assistant, system
    content TEXT NOT NULL,
    channel_id VARCHAR(36),
    model VARCHAR(255),
    tokens INTEGER DEFAULT 0,
    created_at DATETIME,
    deleted_at DATETIME
);

CREATE INDEX idx_messages_session ON chat_messages(session_id);
```

### 3.2 关系图
```
Channel (1) ───── (N) Model
Channel (1) ───── (N) ModelMapping (作为target)
ModelMapping (N) ───── (1) Channel (作为target)
ChatMessage (N) ───── (1) Channel
APIKey (独立表)
```

## 4. 核心模块设计

### 4.1 渠道管理模块

#### 4.1.1 功能需求
1. 创建、编辑、删除渠道
2. 预置常见服务商配置
3. 支持自定义URL
4. 代理配置
5. 渠道启用/禁用
6. 渠道连接测试

#### 4.1.2 流程设计

**创建渠道流程**:
```
用户输入渠道信息
    ↓
验证必填字段
    ↓
保存到数据库
    ↓
返回渠道ID
```

**测试渠道流程**:
```
发起测试请求
    ↓
读取渠道配置
    ↓
根据渠道类型构建测试请求
    ↓
配置代理（如需要）
    ↓
发送HTTP请求
    ↓
解析响应结果
    ↓
返回测试结果
```

#### 4.1.3 渠道类型处理

**OpenAI渠道**:
- BaseURL: `https://api.openai.com/v1`
- 测试接口: `GET /models`
- 认证方式: `Authorization: Bearer {api_key}`

**Anthropic渠道**:
- BaseURL: `https://api.anthropic.com`
- 测试接口: `POST /v1/messages`
- 认证方式: `x-api-key: {api_key}`
- 额外Header: `anthropic-version: 2023-06-01`

**自定义渠道**:
- 用户自定义BaseURL
- 尝试使用OpenAI兼容格式
- 支持代理配置

### 4.2 模型管理模块

#### 4.2.1 功能需求
1. 自动发现渠道模型
2. 批量导入模型
3. 模型启用/禁用
4. 模型映射配置

#### 4.2.2 自动发现流程

```
选择渠道
    ↓
调用渠道模型接口
    ↓
解析模型列表
    ↓
显示可选模型
    ↓
用户选择模型
    ↓
批量导入到数据库
```

#### 4.2.3 模型映射策略

**映射规则**:
1. 精确匹配: `source_model` 完全匹配
2. 优先级: 按映射规则优先级排序
3. 启用状态: 只使用enabled=true的规则

**查询流程**:
```
请求模型名称
    ↓
查询模型映射表
    ↓
按优先级排序
    ↓
选择第一个可用映射
    ↓
返回目标渠道和模型
```

### 4.3 API密钥管理模块

#### 4.3.1 功能需求
1. 创建、编辑、删除API密钥
2. 密钥配额管理
3. 使用量统计
4. 密钥有效性测试

#### 4.3.2 配额管理

**配额检查流程**:
```
接收API请求
    ↓
验证API密钥
    ↓
检查密钥是否启用
    ↓
检查配额限制
    ↓
更新使用量
    ↓
处理请求
```

**配额类型**:
- 无限制: `quota = 0`
- 固定配额: `quota > 0`
- 使用量计算: `used_quota += tokens`

### 4.4 统一网关服务

#### 4.4.1 网关架构

```
客户端请求
    ↓
API密钥验证
    ↓
模型映射查询
    ↓
路由决策
    ↓
目标渠道选择
    ↓
请求转发
    ↓
响应返回
```

#### 4.4.2 路由策略

**策略1: 模型映射路由**
- 根据请求模型名称查找映射规则
- 转发到指定的目标渠道和模型

**策略2: 优先级路由**
- 在同一模型有多个渠道时
- 根据渠道优先级选择
- 考虑渠道负载和健康状态

**策略3: 负载均衡**
- 轮询分配到多个可用渠道
- 根据响应时间和成功率动态调整

### 4.5 在线对话模块

#### 4.5.1 对话流程

```
用户选择渠道和模型
    ↓
输入消息
    ↓
发送到后端
    ↓
后端路由到目标渠道
    ↓
调用大模型API
    ↓
流式返回响应
    ↓
前端实时显示
```

#### 4.5.2 消息管理

**消息结构**:
```typescript
interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  tokens?: number
  timestamp?: Date
}
```

**会话管理**:
- 每个对话会话唯一ID
- 保存历史消息
- 支持上下文连续对话

## 5. 接口设计

### 5.1 统一响应格式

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

### 5.2 状态码定义

- `200`: 成功
- `400`: 请求参数错误
- `401`: 未授权
- `403`: 禁止访问
- `404`: 资源不存在
- `500`: 服务器内部错误

### 5.3 接口列表

详见《API文档.md》

## 6. 安全设计

### 6.1 API密钥安全

1. **存储安全**: 
   - 密钥加密存储（AES-256）
   - 数据库连接加密

2. **传输安全**:
   - HTTPS/TLS加密传输
   - 请求签名验证

3. **访问控制**:
   - 密钥权限隔离
   - 配额限制

### 6.2 代理安全

1. **代理验证**:
   - 代理地址格式验证
   - 代理连接测试

2. **代理隔离**:
   - 每个渠道独立代理配置
   - 避免代理冲突

### 6.3 数据安全

1. **数据备份**:
   - 定期数据库备份
   - 数据导出功能

2. **数据删除**:
   - 软删除机制
   - 清理过期数据

## 7. 性能优化

### 7.1 数据库优化

1. **索引优化**: 为常用查询字段建立索引
2. **查询优化**: 使用JOIN减少查询次数
3. **连接池**: 配置数据库连接池

### 7.2 缓存策略

1. **模型缓存**: 缓存已获取的模型列表
2. **映射缓存**: 缓存模型映射关系
3. **密钥缓存**: 缓存API密钥验证结果

### 7.3 请求优化

1. **并发控制**: 限制并发请求数
2. **超时设置**: 合理设置请求超时
3. **重试机制**: 失败请求自动重试

## 8. 扩展性设计

### 8.1 渠道扩展

添加新渠道类型的步骤:
1. 定义渠道类型枚举
2. 实现渠道测试逻辑
3. 实现模型获取逻辑
4. 更新前端界面

### 8.2 功能扩展

预留扩展点:
1. 插件系统架构
2. Webhook通知
3. 日志分析
4. 监控告警

## 9. 技术选型理由

### 9.1 后端技术选型

**选择Go语言的原因**:
1. **高性能**: 编译型语言，执行效率高
2. **并发支持**: 原生支持协程，适合高并发场景
3. **生态丰富**: Gin、GORM等成熟框架
4. **易部署**: 单一二进制文件，部署简单
5. **类型安全**: 静态类型，减少运行时错误

**选择Gin框架的原因**:
1. **高性能**: 路由性能优异
2. **易用性**: API简洁直观
3. **中间件丰富**: 支持各种中间件
4. **文档完善**: 社区活跃，文档齐全

**选择GORM的原因**:
1. **功能全面**: 支持CRUD、关联、事务等
2. **易上手**: 类似于Active Record
3. **支持多种数据库**: SQLite、MySQL、PostgreSQL
4. **自动迁移**: 支持Schema自动迁移

### 9.2 前端技术选型

**选择React的原因**:
1. **组件化**: 组件复用，提高开发效率
2. **生态丰富**: 大量第三方库
3. **性能优异**: 虚拟DOM优化
4. **TypeScript支持**: 类型安全

**选择Tailwind CSS的原因**:
1. **实用优先**: 快速构建界面
2. **可定制**: 易于定制主题
3. **体积小**: 按需加载
4. **开发体验**: 原子类，易于维护

## 10. 未来规划

### 10.1 短期规划
1. 完善单元测试
2. 添加用户认证系统
3. 实现更细粒度的权限控制
4. 优化前端UI/UX

### 10.2 长期规划
1. 支持更多渠道类型
2. 实现分布式部署
3. 添加监控和告警
4. 开发移动端应用
5. 支持插件系统

---

**文档版本**: v1.0  
**最后更新**: 2026-01-31  
**维护者**: LLM API Manager Team
