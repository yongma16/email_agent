const API_BASE_URL = 'http://10.46.227.57:5000'

export interface ChatFile {
    type: 'image' | 'document' | 'audio' | 'video'
    transfer_method: 'remote_url' | 'local_file'
    url: string
}

export interface ChatRequest {
    query: string
    conversation_id?: string
    inputs?: Record<string, any>
    files?: ChatFile[] // File objects with type, transfer_method, and url
    response_mode?: 'blocking' | 'streaming'
}

export interface ChatResponse {
    success: boolean
    data: {
        answer: string
        conversation_id?: string
        message_id?: string
        [key: string]: any
    }
    timestamp?: string
    error?: string
    message?: string
}

/**
 * 调用 Dify Agent API (Blocking 模式)
 */
export async function chatAgent(request: ChatRequest): Promise<ChatResponse> {
    const response = await fetch(`${API_BASE_URL}/api/agent/chat`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            query: request.query,
            conversation_id: request.conversation_id || '',
            inputs: request.inputs || {},
            files: request.files || [],
            response_mode: request.response_mode || 'blocking',
        }),
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    return response.json()
}

/**
 * 流式调用 Dify Agent API
 */
export interface StreamChunk {
    event: string
    data: string
    task_id?: string
    conversation_id?: string
    message_id?: string
    answer?: string // 完整答案（累积的）
    delta?: string // 增量内容
    [key: string]: any
}

export interface StreamCallbacks {
    onChunk: (chunk: StreamChunk) => void
    onError: (error: Error) => void
    onComplete: (taskId?: string, conversationId?: string) => void
}

export function chatAgentStream(
    request: ChatRequest,
    callbacks: StreamCallbacks
): () => void {
    const abortController = new AbortController()

    fetch(`${API_BASE_URL}/api/agent/chat`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            query: request.query,
            conversation_id: request.conversation_id || '',
            inputs: request.inputs || {},
            files: request.files || [],
            response_mode: 'streaming',
        }),
        signal: abortController.signal,
    })
        .then(async (response) => {
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}))
                throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
            }

            if (!response.body) {
                throw new Error('Response body is null')
            }

            const reader = response.body.getReader()
            const decoder = new TextDecoder()
            let buffer = ''
            let taskId: string | undefined
            let conversationId: string | undefined
            let currentEvent: string | undefined

            try {
                while (true) {
                    const { done, value } = await reader.read()
                    if (done) break

                    buffer += decoder.decode(value, { stream: true })
                    const lines = buffer.split('\n')
                    buffer = lines.pop() || ''

                    for (const line of lines) {
                        const trimmedLine = line.trim()
                        if (trimmedLine === '') continue

                        // 解析 SSE 格式
                        if (trimmedLine.startsWith('event: ')) {
                            // 保存当前事件类型
                            currentEvent = trimmedLine.slice(7).trim()
                        } else if (trimmedLine.startsWith('data: ')) {
                            try {
                                const dataStr = trimmedLine.slice(6).trim()
                                if (dataStr === '[DONE]' || dataStr === '') {
                                    currentEvent = undefined
                                    continue
                                }

                                const data = JSON.parse(dataStr)

                                // 将事件类型添加到数据中
                                if (currentEvent) {
                                    data.event = currentEvent
                                }

                                // 提取 task_id 和 conversation_id
                                if (data.task_id) {
                                    taskId = data.task_id
                                }
                                if (data.conversation_id) {
                                    conversationId = data.conversation_id
                                }

                                // 调用回调处理数据块
                                callbacks.onChunk(data)

                                // 重置事件类型
                                currentEvent = undefined
                            } catch (e) {
                                // 如果不是 JSON，可能是其他格式的数据，记录但不中断
                                console.warn('Failed to parse SSE data:', trimmedLine, e)
                                currentEvent = undefined
                            }
                        }
                    }
                }

                callbacks.onComplete(taskId, conversationId)
            } catch (error) {
                if (error instanceof Error && error.name !== 'AbortError') {
                    callbacks.onError(error)
                }
            }
        })
        .catch((error) => {
            if (error.name !== 'AbortError') {
                callbacks.onError(error)
            }
        })

    // 返回取消函数
    return () => {
        abortController.abort()
    }
}

/**
 * 从文本中提取 HTML 或 MJML 内容
 * 支持从 markdown 代码块中提取，或直接返回 HTML/MJML
 */
export interface ExtractedContent {
    html: string | null
    mjml: string | null
}

export function extractContent(text: string): ExtractedContent {
    if (!text) return { html: null, mjml: null }

    let html: string | null = null
    let mjml: string | null = null

    // 尝试从 markdown 代码块中提取 MJML
    const mjmlCodeBlockRegex = /```mjml\s*([\s\S]*?)```/i
    const mjmlMatch = text.match(mjmlCodeBlockRegex)
    if (mjmlMatch) {
        mjml = mjmlMatch[1].trim()
    }

    // 尝试从 markdown 代码块中提取 HTML
    const htmlCodeBlockRegex = /```html\s*([\s\S]*?)```/i
    const htmlCodeBlockMatch = text.match(htmlCodeBlockRegex)
    if (htmlCodeBlockMatch) {
        html = htmlCodeBlockMatch[1].trim()
    }

    // 尝试从普通代码块中提取（可能是 HTML 或 MJML）
    const codeBlockRegex = /```\s*([\s\S]*?)```/g
    let match
    while ((match = codeBlockRegex.exec(text)) !== null) {
        const code = match[1].trim()
        // 检查是否是 MJML（包含 <mj- 标签）
        if (/<mj-[\s\S]*>/i.test(code) && !mjml) {
            mjml = code
        }
        // 检查是否是 HTML（包含普通 HTML 标签）
        else if (/<[a-z][\s\S]*>/i.test(code) && !html && !mjml) {
            html = code
        }
    }

    // 如果文本本身包含 MJML 标签，直接提取
    if (!mjml && /<mj-[\s\S]*>/i.test(text)) {
        const mjmlStart = text.indexOf('<mj-')
        const mjmlEnd = text.lastIndexOf('>')
        if (mjmlStart !== -1 && mjmlEnd !== -1 && mjmlEnd > mjmlStart) {
            mjml = text.substring(mjmlStart, mjmlEnd + 1).trim()
        }
    }

    // 如果文本本身包含 HTML 标签，直接提取
    if (!html && /<[a-z][\s\S]*>/i.test(text)) {
        const htmlStart = text.indexOf('<')
        const htmlEnd = text.lastIndexOf('>')
        if (htmlStart !== -1 && htmlEnd !== -1 && htmlEnd > htmlStart) {
            html = text.substring(htmlStart, htmlEnd + 1).trim()
        }
    }

    return { html, mjml }
}

/**
 * 从文本中提取 HTML 内容（向后兼容）
 */
export function extractHTML(text: string): string | null {
    return extractContent(text).html
}

/**
 * 上传文件到服务器
 */
export interface UploadResponse {
    success: boolean
    total: number
    successful: number
    failed: number
    results: Array<{
        filename: string
        success: boolean
        data: {
            id?: string
            file_id?: string
            url?: string
            source_url?: string
            [key: string]: any
        }
    }>
    errors?: Array<{
        filename: string
        success: boolean
        error: string
        status?: number
    }>
    timestamp?: string
}

export async function uploadFile(file: File): Promise<UploadResponse> {
    const formData = new FormData()
    formData.append('file', file)

    const response = await fetch(`${API_BASE_URL}/api/agent/upload`, {
        method: 'POST',
        body: formData,
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    return response.json()
}

/**
 * 停止 AI 响应
 */
export interface StopChatResponse {
    success: boolean
    data?: any
    task_id?: string
    timestamp?: string
    error?: string
    message?: string
}

export async function stopChat(taskId: string): Promise<StopChatResponse> {
    const response = await fetch(`${API_BASE_URL}/api/agent/chat/${taskId}/stop`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            user: 'default-user'
        }),
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    return response.json()
}

/**
 * 提交消息反馈（点赞/点踩）
 */
export interface FeedbackRequest {
    rating: 'like' | 'dislike'
    user?: string
    content?: string
}

export interface FeedbackResponse {
    result: string
    [key: string]: any
}

export async function submitFeedback(messageId: string, feedback: FeedbackRequest): Promise<FeedbackResponse> {
    const response = await fetch(`${API_BASE_URL}/api/agent/messages/${messageId}/feedbacks`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            rating: feedback.rating,
            user: feedback.user || 'default-user',
            content: feedback.content || ''
        }),
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    return response.json()
}

/**
 * 获取对话历史消息
 */
export interface GetMessagesRequest {
    conversation_id: string
    user?: string
}

export interface DifyMessage {
    id: string
    conversation_id: string
    inputs: Record<string, any>
    query: string
    answer: string
    message_id: string
    feedback?: {
        rating: 'like' | 'dislike'
        [key: string]: any
    }
    created_at: number
    [key: string]: any
}

export interface GetMessagesResponse {
    limit: number
    has_more: boolean
    data: DifyMessage[]
}

export async function getMessages(request: GetMessagesRequest): Promise<GetMessagesResponse> {
    const params = new URLSearchParams({
        conversation_id: request.conversation_id,
        ...(request.user && { user: request.user })
    })

    const response = await fetch(`${API_BASE_URL}/api/agent/messages?${params.toString()}`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    return response.json()
}

/**
 * 获取建议问题
 */
export interface GetSuggestedQuestionsRequest {
    message_id: string
    user?: string
}

export interface GetSuggestedQuestionsResponse {
    result: string
    data: string[]
}

export async function getSuggestedQuestions(request: GetSuggestedQuestionsRequest): Promise<GetSuggestedQuestionsResponse> {
    const params = new URLSearchParams()
    if (request.user) {
        params.append('user', request.user)
    }

    const url = `${API_BASE_URL}/api/agent/messages/${request.message_id}/suggested${params.toString() ? '?' + params.toString() : ''}`

    const response = await fetch(url, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    return response.json()
}
