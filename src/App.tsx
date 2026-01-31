import { useState, useEffect } from 'react'
import { 
  LayoutDashboard, 
  Plug, 
  Bot, 
  Key, 
  GitBranch, 
  MessageSquare, 
  Plus, 
  Settings, 
  RefreshCw, 
  Trash2, 
  Edit, 
  CheckCircle, 
  XCircle,
  Link,
  FileText,
  Eye,
  EyeOff,
  Send,
  Activity,
  ChevronRight
} from 'lucide-react'
import './App.css'

// 类型定义
interface Channel {
  id: string
  name: string
  type: string
  baseUrl: string
  apiKey: string
  proxyUrl: string
  enabled: boolean
  remark: string
  priority: number
  models?: Model[]
  createdAt: string
}

interface Model {
  id: string
  channelId: string
  name: string
  displayName: string
  enabled: boolean
}

interface APIKey {
  id: string
  key: string
  name: string
  remark: string
  enabled: boolean
  quota: number
  usedQuota: number
}

interface ModelMapping {
  id: string
  sourceModel: string
  targetChannel: string
  targetModel: string
  priority: number
  enabled: boolean
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

// API服务类
class APIService {
  private baseURL = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') 
    ? 'http://localhost:8080/api' 
    : '/api'

  async fetchAPI(method: string, endpoint: string, data?: any) {
    const response = await fetch(`${this.baseURL}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: data ? JSON.stringify(data) : undefined,
    })
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
    }
    return response.json()
  }

  // 渠道相关
  async getChannels() { return this.fetchAPI('GET', '/channels') }
  async createChannel(channel: Partial<Channel>) { return this.fetchAPI('POST', '/channels', channel) }
  async updateChannel(id: string, channel: Partial<Channel>) { return this.fetchAPI('PUT', `/channels/${id}`, channel) }
  async deleteChannel(id: string) { return this.fetchAPI('DELETE', `/channels/${id}`) }
  async testChannel(id: string) { return this.fetchAPI('POST', `/channels/${id}/test`) }
  async testModel(channelId: string, model: string) { return this.fetchAPI('POST', `/channels/${channelId}/test-model`, { model }) }
  async fetchModels(id: string) { return this.fetchAPI('GET', `/channels/${id}/models`) }
  async importModels(id: string, models: string[]) { return this.fetchAPI('POST', `/channels/${id}/models/import`, { models }) }

  // 模型相关
  async getModels(channelId?: string) {
    // 传递足够大的 pageSize 来获取所有数据
    const queryParams = new URLSearchParams({
      page: '1',
      pageSize: '9999'
    })
    if (channelId) {
      queryParams.append('channelId', channelId)
    }
    const response = await this.fetchAPI('GET', `/models?${queryParams.toString()}`)
    return response.data || []
  }
  async updateModel(id: string, model: Partial<Model>) { return this.fetchAPI('PUT', `/models/${id}`, model) }
  async deleteModel(id: string) { return this.fetchAPI('DELETE', `/models/${id}`) }

  // API密钥相关
  async getAPIKeys() { return this.fetchAPI('GET', '/apikeys') }
  async createAPIKey(apiKey: Partial<APIKey>) { return this.fetchAPI('POST', '/apikeys', apiKey) }
  async updateAPIKey(id: string, apiKey: Partial<APIKey>) { return this.fetchAPI('PUT', `/apikeys/${id}`, apiKey) }
  async deleteAPIKey(id: string) { return this.fetchAPI('DELETE', `/apikeys/${id}`) }
  async testAPIKey(id: string) { return this.fetchAPI('POST', `/apikeys/${id}/test`) }

  // 模型映射相关
  async getMappings() { return this.fetchAPI('GET', '/mappings') }
  async createMapping(mapping: Partial<ModelMapping>) { return this.fetchAPI('POST', '/mappings', mapping) }
  async updateMapping(id: string, mapping: Partial<ModelMapping>) { return this.fetchAPI('PUT', `/mappings/${id}`, mapping) }
  async deleteMapping(id: string) { return this.fetchAPI('DELETE', `/mappings/${id}`) }

  // 统计信息
  async getStats() { return this.fetchAPI('GET', '/stats') }

  // 聊天完成
  async chatCompletion(model: string, messages: ChatMessage[]) {
    return this.fetchAPI('POST', '/chat/completions', { model, messages, stream: false })
  }
}

const apiService = new APIService()

// 主应用组件
function App() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [channels, setChannels] = useState<Channel[]>([])
  const [models, setModels] = useState<Model[]>([])
  const [apiKeys, setAPIKeys] = useState<APIKey[]>([])
  const [mappings, setMappings] = useState<ModelMapping[]>([])
  const [stats, setStats] = useState<any>({})

  // 分页状态
  const [modelPage, setModelPage] = useState(1)
  const [modelPageSize] = useState(20)

  // 批量操作状态
  const [selectedModels, setSelectedModels] = useState<string[]>([])
  const [isBatchTesting, setIsBatchTesting] = useState(false)

  // 聊天状态
  const [selectedChannel, setSelectedChannel] = useState<string>('')
  const [selectedModel, setSelectedModel] = useState<string>('')
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // 模态框状态
  const [showChannelModal, setShowChannelModal] = useState(false)
  const [showAPIKeyModal, setShowAPIKeyModal] = useState(false)
  const [showMappingModal, setShowMappingModal] = useState(false)
  const [showAddModelModal, setShowAddModelModal] = useState(false)
  const [editingChannel, setEditingChannel] = useState<Partial<Channel> | null>(null)
  const [editingAPIKey, setEditingAPIKey] = useState<Partial<APIKey> | null>(null)
  const [currentChannelId, setCurrentChannelId] = useState<string>('')
  
  // 测试结果状态
  interface TestResult {
    loading: boolean
    success?: boolean
    time?: number
    error?: string
  }
  const [testResults, setTestResults] = useState<Record<string, TestResult>>({})
  const [toast, setToast] = useState<{ show: boolean, message: string, type: 'success' | 'error' }>({ show: false, message: '', type: 'success' })

  // 加载数据
  useEffect(() => {
    loadData()
  }, [])

  // Toast自动消失
  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000)
      return () => clearTimeout(timer)
    }
  }, [toast.show])

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ show: true, message, type })
  }

  const loadData = async () => {
    try {
      const [channelsData, modelsData, apiKeysData, mappingsData, statsData] = await Promise.all([
        apiService.getChannels(),
        apiService.getModels(),
        apiService.getAPIKeys(),
        apiService.getMappings(),
        apiService.getStats()
      ])
      setChannels(channelsData)
      setModels(Array.isArray(modelsData) ? modelsData : [])
      setAPIKeys(apiKeysData)
      setMappings(mappingsData)
      setStats(statsData)
    } catch (error) {
      console.error('加载数据失败:', error)
      showToast('加载数据失败', 'error')
    }
  }

  // 获取延迟颜色
  const getLatencyColor = (seconds: number) => {
    if (seconds < 1) return 'text-emerald-500 bg-emerald-50 border-emerald-100'
    if (seconds < 2) return 'text-green-600 bg-green-50 border-green-100'
    if (seconds < 3) return 'text-yellow-600 bg-yellow-50 border-yellow-100'
    return 'text-red-600 bg-red-50 border-red-100'
  }

  // 处理模型测试
  const handleTestModel = async (model: Model) => {
    setTestResults(prev => ({ ...prev, [model.id]: { loading: true } }))
    try {
      const res: any = await apiService.testModel(model.channelId, model.name)
      if (res.success) {
        setTestResults(prev => ({
          ...prev,
          [model.id]: { loading: false, success: true, time: res.time }
        }))
        showToast(`测试成功: ${model.name}`, 'success')
      } else {
        setTestResults(prev => ({
          ...prev,
          [model.id]: { loading: false, success: false, error: res.error }
        }))
        showToast(`测试失败: ${res.error}`, 'error')
      }
    } catch (error: any) {
      setTestResults(prev => ({
        ...prev,
        [model.id]: { loading: false, success: false, error: error.message }
      }))
      showToast(`测试出错: ${error.message}`, 'error')
    }
  }

  // 批量测试模型
  const handleBatchTestModels = async () => {
    if (selectedModels.length === 0) {
      showToast('请先选择要测试的模型', 'error')
      return
    }

    setIsBatchTesting(true)
    const selectedModelObjs = models.filter(m => selectedModels.includes(m.id))

    for (const model of selectedModelObjs) {
      await handleTestModel(model)
    }

    setIsBatchTesting(false)
    showToast(`批量测试完成，共测试 ${selectedModels.length} 个模型`, 'success')
  }

  // 批量启用/禁用模型
  const handleBatchToggleModels = async (enabled: boolean) => {
    if (selectedModels.length === 0) {
      showToast('请先选择要操作的模型', 'error')
      return
    }

    try {
      await Promise.all(
        selectedModels.map(id => apiService.updateModel(id, { enabled }))
      )
      await loadData()
      setSelectedModels([])
      showToast(`成功${enabled ? '启用' : '禁用'} ${selectedModels.length} 个模型`, 'success')
    } catch (error: any) {
      showToast(`批量操作失败: ${error.message}`, 'error')
    }
  }

  // 批量删除模型
  const handleBatchDeleteModels = async () => {
    if (selectedModels.length === 0) {
      showToast('请先选择要删除的模型', 'error')
      return
    }

    if (!confirm(`确定要删除选中的 ${selectedModels.length} 个模型吗？此操作不可恢复！`)) {
      return
    }

    try {
      await Promise.all(
        selectedModels.map(id => apiService.deleteModel(id))
      )
      await loadData()
      setSelectedModels([])
      showToast(`成功删除 ${selectedModels.length} 个模型`, 'success')
    } catch (error: any) {
      showToast(`批量删除失败: ${error.message}`, 'error')
    }
  }

  // 全选/取消全选当前页
  const handleToggleSelectAll = () => {
    const currentPageModels = models.slice((modelPage - 1) * modelPageSize, modelPage * modelPageSize)
    const currentPageIds = currentPageModels.map(m => m.id)
    const allCurrentPageSelected = currentPageIds.every(id => selectedModels.includes(id))

    if (allCurrentPageSelected && currentPageIds.length > 0) {
      // 取消选择当前页
      setSelectedModels(prev => prev.filter(id => !currentPageIds.includes(id)))
    } else {
      // 选择当前页
      setSelectedModels(prev => [...new Set([...prev, ...currentPageIds])])
    }
  }

  // 全选所有数据
  const handleSelectAllModels = () => {
    if (selectedModels.length === models.length) {
      setSelectedModels([])
    } else {
      setSelectedModels(models.map(m => m.id))
    }
  }

  // 切换单个模型选择
  const handleToggleSelectModel = (modelId: string) => {
    setSelectedModels(prev =>
      prev.includes(modelId)
        ? prev.filter(id => id !== modelId)
        : [...prev, modelId]
    )
  }

  // 渲染仪表盘
  const renderDashboard = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard title="总渠道数" value={stats.totalChannels || 0} icon={<Plug className="w-6 h-6" />} color="blue" />
        <StatCard title="启用渠道" value={stats.enabledChannels || 0} icon={<CheckCircle className="w-6 h-6" />} color="green" />
        <StatCard title="API密钥" value={stats.totalAPIKeys || 0} icon={<Key className="w-6 h-6" />} color="purple" />
        <StatCard title="可用模型" value={models.length} icon={<Bot className="w-6 h-6" />} color="orange" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="最近的渠道" icon={<Activity className="w-5 h-5 text-blue-600" />}>
          <div className="space-y-3">
            {channels.slice(0, 5).map(channel => (
              <div key={channel.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors group cursor-pointer" onClick={() => setActiveTab('channels')}>
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${channel.enabled ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                  <span className="font-medium text-gray-700">{channel.name}</span>
                  <span className="text-[10px] px-2 py-0.5 bg-white border border-gray-200 text-gray-500 rounded uppercase font-bold">{channel.type}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
              </div>
            ))}
            {channels.length === 0 && <p className="text-gray-500 text-center py-8 bg-gray-50 rounded-xl border border-dashed">暂无渠道</p>}
          </div>
        </Card>

        <Card title="快速操作" icon={<Settings className="w-5 h-5 text-purple-600" />}>
          <div className="grid grid-cols-2 gap-3">
            <ActionButton onClick={() => setShowChannelModal(true)} icon={<Plus className="w-5 h-5" />} label="添加渠道" color="blue" />
            <ActionButton onClick={() => setShowAPIKeyModal(true)} icon={<Key className="w-5 h-5" />} label="创建密钥" color="purple" />
            <ActionButton onClick={() => setActiveTab('chat')} icon={<MessageSquare className="w-5 h-5" />} label="开始对话" color="green" />
            <ActionButton onClick={() => setActiveTab('channels')} icon={<Settings className="w-5 h-5" />} label="管理配置" color="orange" />
          </div>
        </Card>
      </div>
    </div>
  )

  // 渲染渠道管理
  const renderChannels = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Plug className="text-blue-600" /> 渠道管理
        </h2>
        <button onClick={() => { setEditingChannel(null); setShowChannelModal(true) }}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 shadow-lg shadow-blue-200 transition-all active:scale-95">
          <Plus className="w-4 h-4" /> 添加渠道
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {channels.map(channel => (
          <ChannelCard key={channel.id} channel={channel} onEdit={handleEditChannel} onDelete={handleDeleteChannel} onTest={handleTestChannel} onFetchModels={handleFetchModels} onAddModels={handleAddModels} />
        ))}
        {channels.length === 0 && (
          <div className="col-span-full text-center py-20 bg-white rounded-2xl border-2 border-dashed border-gray-200">
            <Plug className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-xl text-gray-500">暂无渠道，点击上方按钮添加第一个渠道</p>
          </div>
        )}
      </div>
    </div>
  )

  // 渲染模型管理
  const renderModels = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Bot className="text-orange-600" /> 模型管理
        </h2>
        <div className="flex gap-4">
          <select onChange={(e) => {
              setSelectedModels([])
              if (e.target.value) {
                apiService.getModels(e.target.value).then(data => {
                  const modelArray = Array.isArray(data) ? data : []
                  setModels(modelArray)
                })
              } else {
                apiService.getModels().then(data => {
                  const modelArray = Array.isArray(data) ? data : []
                  setModels(modelArray)
                })
              }
            }}
            className="px-4 py-2 border rounded-xl bg-white shadow-sm outline-none focus:ring-2 focus:ring-orange-500 transition-all text-sm">
            <option value="">所有渠道模型</option>
            {channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      {/* 批量操作按钮栏 */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          {selectedModels.length > 0 ? (
            <>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-blue-600" />
                <span className="text-sm font-bold text-blue-900">已选择 {selectedModels.length} / {models.length} 个模型</span>
              </div>
              <button
                onClick={() => setSelectedModels([])}
                className="text-xs font-bold text-gray-500 hover:text-gray-700 underline">
                清空选择
              </button>
            </>
          ) : (
            <span className="text-sm text-gray-500">未选择任何模型</span>
          )}
        </div>
        <div className="flex gap-3">
          {/* 全选按钮组 */}
          <div className="flex gap-2 mr-4 border-r border-gray-300 pr-4">
            <button
              onClick={handleToggleSelectAll}
              className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center gap-1.5 text-xs font-bold transition-all">
              <CheckCircle className="w-3.5 h-3.5" />
              全选当前页
            </button>
            <button
              onClick={handleSelectAllModels}
              className="px-3 py-1.5 bg-orange-100 text-orange-700 rounded-lg hover:bg-orange-200 flex items-center gap-1.5 text-xs font-bold transition-all">
              <CheckCircle className="w-3.5 h-3.5" />
              全选所有
            </button>
          </div>

          {/* 批量操作按钮 */}
          {selectedModels.length > 0 && (
            <>
            <button
              onClick={handleBatchTestModels}
              disabled={isBatchTesting}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm font-bold transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
              {isBatchTesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
              批量测试
            </button>
            <button
              onClick={() => handleBatchToggleModels(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2 text-sm font-bold transition-all active:scale-95">
              <CheckCircle className="w-4 h-4" />
              批量启用
            </button>
            <button
              onClick={() => handleBatchToggleModels(false)}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center gap-2 text-sm font-bold transition-all active:scale-95">
              <XCircle className="w-4 h-4" />
              批量禁用
            </button>
            <button
              onClick={handleBatchDeleteModels}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2 text-sm font-bold transition-all active:scale-95">
              <Trash2 className="w-4 h-4" />
              批量删除
            </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                  选择
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">模型名称</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">显示名称</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">所属渠道</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">状态</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">测试</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {models.slice((modelPage - 1) * modelPageSize, modelPage * modelPageSize).map(model => (
                <tr key={model.id} className={`hover:bg-gray-50/50 transition-colors ${selectedModels.includes(model.id) ? 'bg-blue-50/30' : ''}`}>
                  <td className="px-6 py-4">
                    <input
                      type="checkbox"
                      checked={selectedModels.includes(model.id)}
                      onChange={() => handleToggleSelectModel(model.id)}
                      className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500 cursor-pointer"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <code className="text-sm font-mono text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{model.name}</code>
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-gray-700">{model.displayName}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {channels.find(c => c.id === model.channelId)?.name || '未知渠道'}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${model.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {model.enabled ? '启用' : '禁用'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {(() => {
                      const result = testResults[model.id]
                      if (!result) {
                        return (
                          <button onClick={() => handleTestModel(model)}
                            className="text-xs font-bold text-gray-500 hover:text-gray-700 bg-gray-100 px-3 py-1.5 rounded-lg hover:bg-gray-200 transition-colors">
                            测试
                          </button>
                        )
                      }
                      if (result.loading) {
                        return (
                          <div className="flex items-center gap-1 bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg text-xs font-bold">
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            <span>...</span>
                          </div>
                        )
                      }
                      if (result.success && result.time !== undefined) {
                        return (
                          <button onClick={() => handleTestModel(model)}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${getLatencyColor(result.time)}`}>
                            <Activity className="w-3 h-3" />
                            <span>{result.time.toFixed(2)}s</span>
                          </button>
                        )
                      }
                      return (
                        <button onClick={() => handleTestModel(model)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 transition-colors"
                          title={result.error}>
                          <XCircle className="w-3 h-3" />
                          <span>失败</span>
                        </button>
                      )
                    })()}
                  </td>
                  <td className="px-6 py-4">
                    <button onClick={() => apiService.updateModel(model.id, { enabled: !model.enabled }).then(() => loadData())}
                      className={`text-sm font-bold ${model.enabled ? 'text-red-500 hover:text-red-700' : 'text-green-500 hover:text-green-700'}`}>
                      {model.enabled ? '禁用' : '启用'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {models.length === 0 && (
            <div className="text-center py-20">
              <Bot className="w-16 h-16 text-gray-200 mx-auto mb-4" />
              <p className="text-gray-500">未找到模型数据，请先在渠道管理中获取模型</p>
            </div>
          )}
        </div>
        
        {/* 分页控件 - 始终显示 */}
        {models.length > 0 && (
          <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-100">
            <span className="text-xs text-gray-500 font-medium">
              显示 {Math.min(((modelPage - 1) * modelPageSize) + 1, models.length)} 到 {Math.min(modelPage * modelPageSize, models.length)} 共 {models.length} 条
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setModelPage(p => Math.max(1, p - 1))}
                disabled={modelPage === 1}
                className="px-4 py-2 text-xs font-bold bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm">
                上一页
              </button>
              <span className="px-4 py-2 text-xs font-bold text-gray-700 bg-white border border-gray-200 rounded-lg">
                第 {modelPage} / {Math.max(1, Math.ceil(models.length / modelPageSize))} 页
              </span>
              <button
                onClick={() => setModelPage(p => p + 1)}
                disabled={modelPage * modelPageSize >= models.length}
                className="px-4 py-2 text-xs font-bold bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm">
                下一页
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )

  // 渲染API密钥管理
  const renderAPIKeys = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Key className="text-purple-600" /> API密钥管理
        </h2>
        <button onClick={() => { setEditingAPIKey(null); setShowAPIKeyModal(true) }}
          className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-2 shadow-lg shadow-purple-200 transition-all active:scale-95">
          <Plus className="w-4 h-4" /> 创建密钥
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {apiKeys.map(apiKey => (
          <APIKeyCard key={apiKey.id} apiKey={apiKey} onEdit={handleEditAPIKey} onDelete={handleDeleteAPIKey} onTest={handleTestAPIKey} />
        ))}
        {apiKeys.length === 0 && (
          <div className="col-span-full text-center py-20 bg-white rounded-2xl border-2 border-dashed border-gray-200">
            <Key className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-xl text-gray-500">暂无API密钥，点击上方按钮创建第一个密钥</p>
          </div>
        )}
      </div>
    </div>
  )

  // 渲染模型映射管理
  const renderMappings = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <GitBranch className="text-green-600" /> 模型映射配置
        </h2>
        <button onClick={() => { setShowMappingModal(true) }}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2 shadow-lg shadow-green-200 transition-all active:scale-95">
          <Plus className="w-4 h-4" /> 添加映射
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {mappings.map(mapping => (
          <div key={mapping.id} className="flex items-center justify-between p-6 bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center gap-8">
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">源模型</span>
                <code className="text-sm font-mono bg-blue-50 text-blue-600 px-3 py-1 rounded-lg border border-blue-100">{mapping.sourceModel}</code>
              </div>
              <div className="flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400">
                  <GitBranch className="w-4 h-4" />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">目标渠道</span>
                <span className="text-sm font-bold text-gray-700">{channels.find(c => c.id === mapping.targetChannel)?.name || mapping.targetChannel}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">目标模型</span>
                <code className="text-sm font-mono bg-purple-50 text-purple-600 px-3 py-1 rounded-lg border border-purple-100">{mapping.targetModel}</code>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right mr-4">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">优先级</span>
                <span className="text-sm font-bold text-gray-700">{mapping.priority}</span>
              </div>
              <button onClick={() => handleDeleteMapping(mapping.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors">
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        ))}
        {mappings.length === 0 && (
          <div className="text-center py-20 bg-white rounded-2xl border-2 border-dashed border-gray-200">
            <GitBranch className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-xl text-gray-500">暂无映射规则，设置映射可实现模型重定向</p>
          </div>
        )}
      </div>
    </div>
  )

  // 渲染对话界面
  const renderChat = () => (
    <div className="h-[calc(100vh-14rem)] flex gap-6 animate-in fade-in duration-500">
      {/* 侧边栏 */}
      <div className="w-80 bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col gap-6">
        <div>
          <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
            <Settings className="w-5 h-5 text-blue-600" /> 对话设置
          </h3>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider">选择渠道</label>
              <select value={selectedChannel} onChange={(e) => { setSelectedChannel(e.target.value); setSelectedModel('') }}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all">
                <option value="">选择渠道</option>
                {channels.filter(c => c.enabled).map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider">选择模型</label>
              <select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)}
                disabled={!selectedChannel}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all disabled:opacity-50">
                <option value="">选择模型</option>
                {models.filter(m => m.channelId === selectedChannel && m.enabled).map(m => (
                  <option key={m.id} value={m.name}>{m.displayName || m.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">已启用渠道</h4>
          <div className="space-y-2">
            {channels.filter(c => c.enabled).map(c => (
              <div key={c.id} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-lg transition-colors group">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                  <span className="text-sm font-medium text-gray-700">{c.name}</span>
                </div>
                <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity uppercase font-bold">{c.type}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 聊天区域 */}
      <div className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {/* 消息列表 */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {chatMessages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center p-12">
              <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center mb-6">
                <MessageSquare className="w-10 h-10 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">欢迎使用在线对话</h3>
              <p className="text-gray-500 max-w-sm">
                在左侧选择您想要使用的渠道 and 模型，即可开始与大模型进行实时对话。
              </p>
            </div>
          )}
          {chatMessages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] px-5 py-3 rounded-2xl shadow-sm ${
                msg.role === 'user' 
                  ? 'bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-tr-none' 
                  : 'bg-gray-100 text-gray-800 rounded-tl-none border border-gray-200'
              }`}>
                <div className={`text-[10px] font-bold uppercase tracking-widest mb-1 opacity-70 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                  {msg.role === 'user' ? 'You' : 'Assistant'}
                </div>
                <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 px-5 py-4 rounded-2xl rounded-tl-none border border-gray-200">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce delay-100"></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce delay-200"></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 输入区域 */}
        <div className="p-6 bg-gray-50/50 border-t border-gray-100">
          <div className="flex gap-4 items-end bg-white p-2 rounded-2xl border border-gray-200 shadow-sm focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
            <textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendMessage())}
              placeholder={selectedModel ? "输入消息... (Shift+Enter 换行)" : "请先选择模型"}
              className="flex-1 px-4 py-3 bg-transparent resize-none outline-none text-gray-700 min-h-[44px] max-h-32"
              rows={1}
              disabled={isLoading || !selectedModel}
            />
            <button
              onClick={handleSendMessage}
              disabled={!selectedModel || !inputMessage || isLoading}
              className="p-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-all active:scale-95 shadow-lg shadow-blue-200"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-3 flex justify-between items-center px-2">
            <p className="text-[10px] text-gray-400 font-medium">当前模型: <span className="text-blue-600">{selectedModel || '未选择'}</span></p>
            <p className="text-[10px] text-gray-400">使用 {selectedChannel ? channels.find(c => c.id === selectedChannel)?.name : '默认'} 渠道</p>
          </div>
        </div>
      </div>
    </div>
  )

  // 处理函数
  const handleEditChannel = (channel: Channel) => {
    setEditingChannel(channel)
    setShowChannelModal(true)
  }

  const handleDeleteChannel = async (id: string) => {
    if (confirm('确定要删除这个渠道吗？')) {
      await apiService.deleteChannel(id)
      loadData()
    }
  }

  const handleTestChannel = async (id: string) => {
    const result: any = await apiService.testChannel(id)
    if (result.success) {
      showToast(`渠道测试成功: ${result.channel}`, 'success')
    } else {
      showToast(`渠道测试失败: ${result.error || '未知错误'}`, 'error')
    }
  }

  const handleFetchModels = async (id: string) => {
    const result: any = await apiService.fetchModels(id)
    if (result.models && result.models.length > 0) {
      // 打开模态框让用户选择要导入的模型
      setCurrentChannelId(id)
      setShowAddModelModal(true)
    } else {
      showToast('未找到可用模型', 'error')
    }
  }

  const handleAddModels = (channelId: string) => {
    setCurrentChannelId(channelId)
    setShowAddModelModal(true)
  }

  const handleEditAPIKey = (apiKey: APIKey) => {
    setEditingAPIKey(apiKey)
    setShowAPIKeyModal(true)
  }

  const handleDeleteAPIKey = async (id: string) => {
    if (confirm('确定要删除这个API密钥吗？')) {
      await apiService.deleteAPIKey(id)
      loadData()
    }
  }

  const handleTestAPIKey = async (id: string) => {
    const result: any = await apiService.testAPIKey(id)
    if (result.valid) {
      showToast(`API密钥有效: ${result.name}`, 'success')
    } else {
      showToast(`API密钥无效: ${result.name}`, 'error')
    }
  }

  const handleDeleteMapping = async (id: string) => {
    await apiService.deleteMapping(id)
    loadData()
  }

  const handleSendMessage = async () => {
    if (!selectedModel || !inputMessage) return

    const userMessage: ChatMessage = { role: 'user', content: inputMessage }
    setChatMessages([...chatMessages, userMessage])
    setInputMessage('')
    setIsLoading(true)

    try {
      const response: any = await apiService.chatCompletion(selectedModel, [...chatMessages, userMessage])
      const assistantMessage: ChatMessage = { role: 'assistant', content: response.message || '抱歉，无法获取响应' }
      setChatMessages(prev => [...prev, assistantMessage])
    } catch (error) {
      const errorMessage: ChatMessage = { role: 'assistant', content: '发送消息失败，请检查配置' }
      setChatMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const saveChannel = async (channel: Partial<Channel>) => {
    if (editingChannel && editingChannel.id) {
      await apiService.updateChannel(editingChannel.id, channel)
    } else {
      await apiService.createChannel(channel)
    }
    setEditingChannel(null)
    setShowChannelModal(false)
    loadData()
  }

  const saveAPIKey = async (apiKey: Partial<APIKey>) => {
    if (editingAPIKey && editingAPIKey.id) {
      await apiService.updateAPIKey(editingAPIKey.id, apiKey)
    } else {
      await apiService.createAPIKey(apiKey)
    }
    setShowAPIKeyModal(false)
    loadData()
  }

  const saveMapping = async (mapping: Partial<ModelMapping>) => {
    await apiService.createMapping(mapping)
    setShowMappingModal(false)
    loadData()
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      {/* 顶部导航 */}
      <nav className="bg-white/80 backdrop-blur-md sticky top-0 z-40 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-800">
                  LLM API Manager
                </h1>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Enterprise API Gateway</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 rounded-full border border-green-100">
                <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-xs font-bold uppercase tracking-wider">System Online</span>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* 主内容区域 */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Tab导航 */}
        <div className="flex gap-1 mb-8 bg-slate-100 p-1.5 rounded-2xl w-fit mx-auto shadow-inner">
          {[
            { id: 'dashboard', label: '仪表盘', icon: <LayoutDashboard className="w-4 h-4" /> },
            { id: 'channels', label: '渠道管理', icon: <Plug className="w-4 h-4" /> },
            { id: 'models', label: '模型管理', icon: <Bot className="w-4 h-4" /> },
            { id: 'apikeys', label: 'API密钥', icon: <Key className="w-4 h-4" /> },
            { id: 'mappings', label: '模型映射', icon: <GitBranch className="w-4 h-4" /> },
            { id: 'chat', label: '在线对话', icon: <MessageSquare className="w-4 h-4" /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${
                activeTab === tab.id
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* 内容区域 */}
        <div className="min-h-[600px]">
          {activeTab === 'dashboard' && renderDashboard()}
          {activeTab === 'channels' && renderChannels()}
          {activeTab === 'models' && renderModels()}
          {activeTab === 'apikeys' && renderAPIKeys()}
          {activeTab === 'mappings' && renderMappings()}
          {activeTab === 'chat' && renderChat()}
        </div>
      </div>

      {/* 渠道模态框 */}
      {showChannelModal && (
        <ChannelModal
          channel={editingChannel}
          onSave={saveChannel}
          onClose={() => setShowChannelModal(false)}
        />
      )}

      {/* API密钥模态框 */}
      {showAPIKeyModal && (
        <APIKeyModal
          apiKey={editingAPIKey}
          onSave={saveAPIKey}
          onClose={() => setShowAPIKeyModal(false)}
        />
      )}

      {/* 映射模态框 */}
      {showMappingModal && (
        <MappingModal
          channels={channels}
          onSave={saveMapping}
          onClose={() => setShowMappingModal(false)}
        />
      )}

      {/* 添加模型模态框 */}
      {showAddModelModal && (
        <AddModelModal
          channelId={currentChannelId}
          onSave={async (models: string[]) => {
            await apiService.importModels(currentChannelId, models)
            loadData()
            setShowAddModelModal(false)
            showToast(`成功添加 ${models.length} 个模型`, 'success')
          }}
          onClose={() => setShowAddModelModal(false)}
        />
      )}

      {/* Toast 提示 */}
      {toast.show && (
        <div className={`fixed top-12 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-in slide-in-from-top-5 z-[100] border ${
          toast.type === 'success' 
            ? 'bg-emerald-500 text-white border-emerald-400' 
            : 'bg-rose-500 text-white border-rose-400'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          <span className="font-bold text-sm whitespace-nowrap">{toast.message}</span>
        </div>
      )}
    </div>
  )
}

// 卡片组件
function StatCard({ title, value, icon, color }: { title: string; value: number | string; icon: React.ReactNode; color: string }) {
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-500 shadow-blue-100',
    green: 'bg-emerald-500 shadow-emerald-100',
    purple: 'bg-violet-500 shadow-violet-100',
    orange: 'bg-amber-500 shadow-amber-100',
  }

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-all group">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{title}</p>
          <p className="text-3xl font-black text-slate-800">{value}</p>
        </div>
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg ${colorMap[color] || colorMap.blue} group-hover:scale-110 transition-transform`}>
          {icon}
        </div>
      </div>
    </div>
  )
}

function Card({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
      <div className="flex items-center gap-3 mb-6">
        {icon && <div className="p-2 bg-slate-50 rounded-xl">{icon}</div>}
        <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">{title}</h3>
      </div>
      {children}
    </div>
  )
}

function ActionButton({ onClick, icon, label, color }: { onClick: () => void; icon: React.ReactNode; label: string; color: string }) {
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white',
    purple: 'bg-violet-50 text-violet-600 hover:bg-violet-600 hover:text-white',
    green: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white',
    orange: 'bg-amber-50 text-amber-600 hover:bg-amber-600 hover:text-white',
  }

  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-4 py-4 rounded-2xl font-bold text-sm transition-all active:scale-95 ${colorMap[color] || colorMap.blue}`}>
      {icon}
      <span>{label}</span>
    </button>
  )
}

function ChannelCard({ channel, onEdit, onDelete, onTest, onFetchModels, onAddModels }: any) {
  const [showTestResult, setShowTestResult] = useState<any>(null)
  const [isTesting, setIsTesting] = useState(false)

  const handleTest = async () => {
    setIsTesting(true)
    try {
      const result = await onTest(channel.id)
      setShowTestResult(result)
    } catch (e: any) {
      setShowTestResult({ success: false, error: e.message })
    }
    setIsTesting(false)
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group">
      <div className="p-8">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl ${channel.enabled ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-300'}`}>
              {channel.type === 'openai' ? <Bot className="w-7 h-7" /> : channel.type === 'anthropic' ? <Activity className="w-7 h-7" /> : <Settings className="w-7 h-7" />}
            </div>
            <div>
              <h3 className="font-black text-lg text-slate-800 tracking-tight">{channel.name}</h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-500 rounded font-black uppercase tracking-widest">{channel.type}</span>
                {channel.enabled ? 
                  <span className="flex items-center gap-1 text-[10px] text-emerald-500 font-black uppercase tracking-widest"><CheckCircle className="w-3 h-3" /> Enabled</span> : 
                  <span className="flex items-center gap-1 text-[10px] text-slate-400 font-black uppercase tracking-widest"><XCircle className="w-3 h-3" /> Disabled</span>
                }
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3 text-sm text-slate-500 mb-8 min-h-[88px]">
          <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl group-hover:bg-blue-50 transition-colors">
            <Link className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <code className="text-[10px] font-bold truncate flex-1 font-mono uppercase tracking-tighter text-slate-600">{channel.baseUrl}</code>
          </div>
          {channel.proxyUrl ? (
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl">
              <RefreshCw className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <code className="text-[10px] font-bold truncate flex-1 font-mono uppercase tracking-tighter text-slate-600">{channel.proxyUrl}</code>
            </div>
          ) : (
            <div className="h-[40px]"></div>
          )}
        </div>

        <div className="flex items-center justify-between mb-8 p-4 bg-blue-600 rounded-2xl shadow-lg shadow-blue-100">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-blue-100" />
            <span className="text-[10px] font-black text-blue-50 uppercase tracking-widest">Available Models</span>
          </div>
          <span className="bg-white text-blue-600 text-xs font-black px-3 py-1 rounded-full shadow-sm">{channel.models?.length || 0}</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => onEdit(channel)} className="flex items-center justify-center gap-2 px-4 py-3 bg-slate-50 text-slate-700 rounded-xl hover:bg-slate-100 text-xs font-bold transition-all active:scale-95">
            <Edit className="w-4 h-4" /> Edit
          </button>
          <button onClick={handleTest} disabled={isTesting} className="flex items-center justify-center gap-2 px-4 py-3 bg-slate-50 text-slate-700 rounded-xl hover:bg-slate-100 text-xs font-bold transition-all active:scale-95 disabled:opacity-50">
            {isTesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />} Test
          </button>
          <button onClick={() => onFetchModels(channel.id)} className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-xs font-bold transition-all active:scale-95 shadow-lg shadow-blue-100">
            <Bot className="w-4 h-4" /> Fetch
          </button>
          <button onClick={() => onAddModels(channel.id)} className="flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 text-xs font-bold transition-all active:scale-95 shadow-lg shadow-green-100">
            <Plus className="w-4 h-4" /> Add
          </button>
          <button onClick={() => onDelete(channel.id)} className="col-span-2 flex items-center justify-center gap-2 px-4 py-3 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 text-xs font-bold transition-all active:scale-95">
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>

        {showTestResult && (
          <div className={`mt-6 p-4 rounded-2xl text-xs ${showTestResult.success ? 'bg-emerald-50 border border-emerald-100 text-emerald-800' : 'bg-rose-50 border border-rose-100 text-rose-800'} animate-in slide-in-from-top-2`}>
            <div className="flex items-center gap-2 font-black uppercase tracking-widest mb-2">
              {showTestResult.success ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {showTestResult.success ? 'Test Passed' : 'Test Failed'}
            </div>
            <pre className="text-[10px] overflow-auto max-h-24 font-mono mt-1 opacity-70 bg-white/50 p-2 rounded-lg">{JSON.stringify(showTestResult, null, 2)}</pre>
          </div>
        )}
      </div>
    </div>
  )
}

function APIKeyCard({ apiKey, onEdit, onDelete, onTest }: any) {
  const [showKey, setShowKey] = useState(false)
  const [copied, setCopied] = useState(false)

  const maskedKey = apiKey.key.slice(0, 8) + '...' + apiKey.key.slice(-4)

  // 生成统一访问URL
  const apiEndpoint = `${window.location.origin}/api/chat/completions`

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8 hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-violet-50 text-violet-600 rounded-2xl flex items-center justify-center">
            <Key className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-black text-lg text-slate-800 tracking-tight">{apiKey.name}</h3>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest ${apiKey.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
              {apiKey.enabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>
        </div>
      </div>

      {/* API密钥显示 */}
      <div className="space-y-4 mb-6">
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">API Key</label>
          <div className="flex items-center justify-between bg-slate-50 px-4 py-3 rounded-2xl border border-slate-100">
            <code className="font-mono text-[11px] font-bold text-slate-600">{showKey ? apiKey.key : maskedKey}</code>
            <div className="flex gap-2">
              <button onClick={() => copyToClipboard(apiKey.key)} className="text-violet-600 hover:text-violet-800 transition-colors p-1" title="复制密钥">
                {copied ? <CheckCircle className="w-4 h-4 text-green-600" /> : <FileText className="w-4 h-4" />}
              </button>
              <button onClick={() => setShowKey(!showKey)} className="text-violet-600 hover:text-violet-800 transition-colors">
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* 统一访问URL */}
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">API Endpoint</label>
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
            <div className="flex items-start gap-2 mb-2">
              <Link className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
              <code className="flex-1 text-[11px] font-mono font-bold text-blue-700 break-all">{apiEndpoint}</code>
              <button
                onClick={() => copyToClipboard(apiEndpoint)}
                className="text-blue-600 hover:text-blue-800 transition-colors p-1 flex-shrink-0"
                title="复制URL">
                {copied ? <CheckCircle className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[10px] text-blue-600 font-medium">兼容OpenAI API格式</p>
          </div>
        </div>

        {/* 使用示例 */}
        <details className="group">
          <summary className="text-[10px] font-bold text-slate-400 uppercase tracking-widest cursor-pointer hover:text-slate-600 transition-colors flex items-center gap-2">
            <ChevronRight className="w-3 h-3 group-open:rotate-90 transition-transform" />
            使用示例
          </summary>
          <div className="mt-3 bg-slate-900 rounded-xl p-4 overflow-x-auto">
            <pre className="text-[10px] text-green-400 font-mono leading-relaxed">
{`curl ${apiEndpoint} \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${apiKey.key}" \\
  -d '{
    "model": "gpt-3.5-turbo",
    "messages": [
      {"role": "user", "content": "Hello!"}
    ]
  }'`}
            </pre>
          </div>
        </details>

        {apiKey.remark && (
          <div className="flex items-center gap-2 text-slate-400 text-xs px-2">
            <FileText className="w-3.5 h-3.5" />
            <span className="font-medium italic">{apiKey.remark}</span>
          </div>
        )}
      </div>

      {/* Quota进度条 */}
      <div className="bg-slate-50 rounded-2xl p-5 mb-8">
        <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
          <span>Quota Usage</span>
          <span>{apiKey.usedQuota} / {apiKey.quota || '∞'}</span>
        </div>
        <div className="bg-slate-200 rounded-full h-2.5 overflow-hidden shadow-inner">
          <div
            className="bg-violet-500 h-full rounded-full transition-all duration-1000 ease-out"
            style={{ width: `${apiKey.quota ? Math.min(100, (apiKey.usedQuota / apiKey.quota) * 100) : 0}%` }}
          ></div>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="grid grid-cols-3 gap-2">
        <button onClick={() => onEdit(apiKey)} className="flex items-center justify-center gap-1.5 px-3 py-3 bg-slate-50 text-slate-700 rounded-xl hover:bg-slate-100 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
          <Edit className="w-3.5 h-3.5" /> Edit
        </button>
        <button onClick={() => { onTest(apiKey.id) }} className="flex items-center justify-center gap-1.5 px-3 py-3 bg-violet-600 text-white rounded-xl hover:bg-violet-700 text-[10px] font-black uppercase tracking-widest shadow-lg shadow-violet-100 transition-all active:scale-95">
          <Activity className="w-3.5 h-3.5" /> Test
        </button>
        <button onClick={() => onDelete(apiKey.id)} className="flex items-center justify-center gap-1.5 px-3 py-3 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
          <Trash2 className="w-3.5 h-3.5" /> Del
        </button>
      </div>
    </div>
  )
}

function ChannelModal({ channel, onSave, onClose }: any) {
  const [formData, setFormData] = useState<Partial<Channel>>(channel || {
    name: '',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    proxyUrl: '',
    enabled: true,
    remark: '',
    priority: 0,
  })

  const [showKey, setShowKey] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave(formData)
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200">
        <div className="p-8 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">{channel ? 'Edit Channel' : 'Add Channel'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400">
             <XCircle className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Channel Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-bold"
              placeholder="e.g. My OpenAI Channel"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Type</label>
              <select
                value={formData.type}
                onChange={(e) => {
                  const type = e.target.value
                  const baseUrl = type === 'openai' ? 'https://api.openai.com/v1' :
                    type === 'anthropic' ? 'https://api.anthropic.com' : ''
                  setFormData({ ...formData, type, baseUrl })
                }}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-bold appearance-none"
              >
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Priority</label>
              <input
                type="number"
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-bold"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Base URL</label>
            <input
              type="text"
              value={formData.baseUrl}
              onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-mono text-xs font-bold"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">API Key</label>
            <div className="relative">
                <input
                    type={showKey ? 'text' : 'password'}
                    value={formData.apiKey}
                    onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-mono text-xs font-bold pr-12"
                    placeholder="sk-..."
                    required
                    autoComplete="new-password"
                    name="api_key_field"
                />
                <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                >
                    {showKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Proxy URL (Optional)</label>
            <input
              type="text"
              value={formData.proxyUrl}
              onChange={(e) => setFormData({ ...formData, proxyUrl: e.target.value })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-mono text-xs font-bold"
              placeholder="http://127.0.0.1:7890"
            />
          </div>

          <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl">
            <input
              type="checkbox"
              id="enabled"
              checked={formData.enabled}
              onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
              className="w-5 h-5 text-blue-600 rounded-lg border-slate-300 focus:ring-blue-500 transition-all"
            />
            <label htmlFor="enabled" className="text-sm font-bold text-slate-700 select-none">Enable this channel immediately</label>
          </div>

          <div className="flex gap-4 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-6 py-4 border border-slate-200 rounded-2xl font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95">
              Cancel
            </button>
            <button type="submit" className="flex-1 px-6 py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95">
              Save Channel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function APIKeyModal({ apiKey, onSave, onClose }: any) {
  const [formData, setFormData] = useState<Partial<APIKey>>(apiKey || {
    key: '',
    name: '',
    remark: '',
    enabled: true,
    quota: 0,
  })

  const generateKey = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    let key = 'sk-'
    for (let i = 0; i < 32; i++) {
      key += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    setFormData({ ...formData, key })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave(formData)
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] shadow-2xl max-w-lg w-full animate-in zoom-in-95 duration-200">
        <div className="p-8 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">{apiKey ? 'Edit Key' : 'Create Key'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400">
             <XCircle className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {!apiKey && (
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Secret Key</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.key}
                  onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                  className="flex-1 px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 outline-none transition-all font-mono text-xs font-bold"
                  placeholder="Click generate or enter manual key"
                  required
                />
                <button type="button" onClick={generateKey} className="px-4 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-all active:scale-95">
                  <RefreshCw className="w-5 h-5 text-slate-600" />
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Display Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 outline-none transition-all font-bold"
              placeholder="e.g. Production API Key"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Quota (0 = Unlimited)</label>
            <input
              type="number"
              value={formData.quota}
              onChange={(e) => setFormData({ ...formData, quota: parseInt(e.target.value) || 0 })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 outline-none transition-all font-bold"
              min="0"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Remark</label>
            <textarea
              value={formData.remark}
              onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 outline-none transition-all font-bold"
              rows={2}
              placeholder="Internal usage details..."
            />
          </div>

          <div className="flex gap-4 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-6 py-4 border border-slate-200 rounded-2xl font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95">
              Cancel
            </button>
            <button type="submit" className="flex-1 px-6 py-4 bg-violet-600 text-white rounded-2xl font-bold hover:bg-violet-700 shadow-lg shadow-violet-200 transition-all active:scale-95">
              {apiKey ? 'Save Changes' : 'Create API Key'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function MappingModal({ channels, onSave, onClose }: any) {
  const [formData, setFormData] = useState<Partial<ModelMapping>>({
    sourceModel: '',
    targetChannel: '',
    targetModel: '',
    priority: 0,
    enabled: true,
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave(formData)
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] shadow-2xl max-w-lg w-full animate-in zoom-in-95 duration-200">
        <div className="p-8 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">New Model Mapping</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400">
             <XCircle className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Source Model</label>
            <input
              type="text"
              value={formData.sourceModel}
              onChange={(e) => setFormData({ ...formData, sourceModel: e.target.value })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-mono text-xs font-bold"
              placeholder="e.g. gpt-4"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Target Channel</label>
            <select
              value={formData.targetChannel}
              onChange={(e) => setFormData({ ...formData, targetChannel: e.target.value })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-bold appearance-none"
              required
            >
              <option value="">Select Target Channel</option>
              {channels.map((c: Channel) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Target Model</label>
            <input
              type="text"
              value={formData.targetModel}
              onChange={(e) => setFormData({ ...formData, targetModel: e.target.value })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-mono text-xs font-bold"
              placeholder="e.g. gpt-4-turbo"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Priority</label>
            <input
              type="number"
              value={formData.priority}
              onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })}
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-bold"
              min="0"
            />
          </div>

          <div className="flex gap-4 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-6 py-4 border border-slate-200 rounded-2xl font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95">
              Cancel
            </button>
            <button type="submit" className="flex-1 px-6 py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all active:scale-95">
              Add Mapping
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AddModelModal({ channelId, onSave, onClose }: any) {
  const [mode, setMode] = useState<'manual' | 'fetch'>('manual')
  const [manualInput, setManualInput] = useState('')
  const [fetchedModels, setFetchedModels] = useState<any[]>([])
  const [selectedModels, setSelectedModels] = useState<string[]>([])
  const [isFetching, setIsFetching] = useState(false)

  const handleFetch = async () => {
    setIsFetching(true)
    try {
      const result: any = await apiService.fetchModels(channelId)
      if (result.models && result.models.length > 0) {
        setFetchedModels(result.models)
        setMode('fetch')
      } else {
        alert('未找到可用模型')
      }
    } catch (error: any) {
      alert('获取模型失败: ' + error.message)
    }
    setIsFetching(false)
  }

  const handleSubmit = () => {
    let models: string[] = []

    if (mode === 'manual') {
      // 手动输入模式：支持逗号、换行、空格分隔
      models = manualInput
        .split(/[,\n\s]+/)
        .map(m => m.trim())
        .filter(m => m.length > 0)
    } else {
      // Fetch模式：使用选中的模型
      models = selectedModels
    }

    if (models.length === 0) {
      alert('请至少添加一个模型')
      return
    }

    onSave(models)
  }

  const toggleModel = (modelName: string) => {
    setSelectedModels(prev =>
      prev.includes(modelName)
        ? prev.filter(m => m !== modelName)
        : [...prev, modelName]
    )
  }

  const selectAll = () => {
    setSelectedModels(fetchedModels.map(m => m.id || m.name))
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200">
        <div className="p-8 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Add Models</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <div className="p-8 space-y-6">
          {/* 模式切换 */}
          <div className="flex gap-3">
            <button
              onClick={() => setMode('manual')}
              className={`flex-1 px-4 py-3 rounded-xl font-bold text-sm transition-all ${
                mode === 'manual'
                  ? 'bg-green-600 text-white shadow-lg shadow-green-200'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}>
              手动输入
            </button>
            <button
              onClick={handleFetch}
              disabled={isFetching}
              className={`flex-1 px-4 py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                mode === 'fetch'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-200'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}>
              {isFetching ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
              从API获取
            </button>
          </div>

          {/* 手动输入模式 */}
          {mode === 'manual' && (
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                模型名称（支持逗号、换行或空格分隔）
              </label>
              <textarea
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-green-500/10 focus:border-green-500 outline-none transition-all font-mono text-xs"
                rows={8}
                placeholder="例如：&#10;gpt-4&#10;gpt-4-turbo&#10;gpt-3.5-turbo&#10;&#10;或者：gpt-4, gpt-4-turbo, gpt-3.5-turbo"
              />
              <p className="text-xs text-slate-500 ml-1">
                已输入 {manualInput.split(/[,\n\s]+/).filter(m => m.trim().length > 0).length} 个模型
              </p>
            </div>
          )}

          {/* Fetch模式 */}
          {mode === 'fetch' && fetchedModels.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  选择要导入的模型 ({selectedModels.length}/{fetchedModels.length})
                </label>
                <button
                  onClick={selectAll}
                  className="text-xs font-bold text-blue-600 hover:text-blue-800 underline">
                  全选
                </button>
              </div>
              <div className="max-h-96 overflow-y-auto bg-slate-50 rounded-xl p-4 space-y-2">
                {fetchedModels.map((model, idx) => {
                  const modelName = model.id || model.name
                  return (
                    <label
                      key={idx}
                      className="flex items-center gap-3 p-3 bg-white rounded-lg hover:bg-blue-50 cursor-pointer transition-colors group">
                      <input
                        type="checkbox"
                        checked={selectedModels.includes(modelName)}
                        onChange={() => toggleModel(modelName)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                      />
                      <code className="flex-1 text-sm font-mono text-slate-700 group-hover:text-blue-700">
                        {modelName}
                      </code>
                    </label>
                  )
                })}
              </div>
            </div>
          )}

          {/* 提交按钮 */}
          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-4 border border-slate-200 rounded-2xl font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95">
              取消
            </button>
            <button
              onClick={handleSubmit}
              className="flex-1 px-6 py-4 bg-green-600 text-white rounded-2xl font-bold hover:bg-green-700 shadow-lg shadow-green-200 transition-all active:scale-95">
              添加模型
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App