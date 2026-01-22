import { useState, useEffect } from 'react'
import './App.css'
import ChatPanel from './components/ChatPanel'
import RenderArea from './components/RenderArea'
import Resizer from './components/Resizer'
import { chatAgentStream, extractContent, stopChat, getMessages, getSuggestedQuestions, DifyMessage } from './services/api'
import { ChatFile } from './services/api'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  type?: 'thinking' | 'plan' | 'files'
  files?: ChatFile[] // 上传的图片文件
  isStreaming?: boolean // 是否为流式消息
  message_id?: string // Dify 返回的 message_id，用于反馈
  suggestedQuestions?: string[] // 建议问题列表
  feedbackRating?: 'like' | 'dislike' // 反馈评分（从历史消息中获取）
}

const CONVERSATION_ID_KEY = 'email_agent_conversation_id'
const DEFAULT_USER = 'default-user' // 默认用户标识

function App() {
  const [messages, setMessages] = useState<Message[]>([])
  const [renderContent, setRenderContent] = useState<{ html: string | null; mjml: string | null }>({ html: null, mjml: null })
  const [isLoading, setIsLoading] = useState(false)
  // 从 localStorage 读取 conversation_id
  const [conversationId, setConversationId] = useState<string>(() => {
    return localStorage.getItem(CONVERSATION_ID_KEY) || ''
  })
  const [chatWidth, setChatWidth] = useState<number>(40) // 初始宽度 40%
  const [currentTaskId, setCurrentTaskId] = useState<string | null>(null)
  const [streamAbort, setStreamAbort] = useState<(() => void) | null>(null)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [loadedConversationId, setLoadedConversationId] = useState<string>('')

  // 将 Dify API 返回的消息格式转换为前端 Message 格式
  const convertDifyMessageToMessage = (difyMsg: DifyMessage): Message[] => {
    const messages: Message[] = []

    // 用户消息
    if (difyMsg.query) {
      messages.push({
        id: `user-${difyMsg.id}`,
        role: 'user',
        content: difyMsg.query,
        timestamp: new Date(difyMsg.created_at * 1000).toISOString(),
      })
    }

    // AI 回复消息 - 即使 answer 为空也创建，用于展示空回复
    // 只要有 message_id 或者有 answer 字段（即使为空），都创建消息
    if (difyMsg.message_id || difyMsg.answer !== undefined) {
      messages.push({
        id: `assistant-${difyMsg.id}`,
        role: 'assistant',
        content: difyMsg.answer || '', // 即使为空也设置为空字符串
        timestamp: new Date(difyMsg.created_at * 1000).toISOString(),
        message_id: difyMsg.message_id,
        // 从历史消息中提取点赞数据
        feedbackRating: difyMsg.feedback?.rating,
      })
    }

    return messages
  }

  // 加载历史消息
  const loadHistoryMessages = async (convId: string) => {
    if (!convId || isLoadingHistory || convId === loadedConversationId) return

    setIsLoadingHistory(true)
    try {
      const response = await getMessages({ conversation_id: convId })

      // 将 Dify 消息转换为前端消息格式
      const historyMessages: Message[] = []

      // 如果返回数据为空，创建空消息展示
      if (!response.data || response.data.length === 0) {
        // 即使数据为空，也创建一个空的 assistant 消息用于展示
        const emptyMessage: Message = {
          id: `empty-${Date.now()}`,
          role: 'assistant',
          content: '',
          timestamp: new Date().toISOString(),
        }
        historyMessages.push(emptyMessage)
      } else {
        response.data.forEach((difyMsg) => {
          const converted = convertDifyMessageToMessage(difyMsg)
          // 即使内容为空也添加，用于展示空回复
          historyMessages.push(...converted)
        })

        // 如果转换后没有消息，确保至少有一个空的 assistant 消息
        if (historyMessages.length === 0) {
          const emptyMessage: Message = {
            id: `empty-${Date.now()}`,
            role: 'assistant',
            content: '',
            timestamp: new Date().toISOString(),
          }
          historyMessages.push(emptyMessage)
        }
      }

      // 按时间戳排序（从旧到新）
      historyMessages.sort((a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      )

      setMessages(historyMessages)
      setLoadedConversationId(convId)

      // 如果有最后一条 AI 消息，提取 HTML/MJML
      const lastAssistantMsg = historyMessages
        .filter(msg => msg.role === 'assistant')
        .pop()
      if (lastAssistantMsg && lastAssistantMsg.content && lastAssistantMsg.content.trim().length > 0) {
        const extracted = extractContent(lastAssistantMsg.content)
        setRenderContent(extracted)
      }
    } catch (error) {
      console.error('加载历史消息失败:', error)
    } finally {
      setIsLoadingHistory(false)
    }
  }

  // 当 conversation_id 更新时，保存到 localStorage
  useEffect(() => {
    if (conversationId) {
      localStorage.setItem(CONVERSATION_ID_KEY, conversationId)
    }
  }, [conversationId])

  // 页面初始化时，如果有 conversation_id，加载历史消息
  useEffect(() => {
    const savedConversationId = localStorage.getItem(CONVERSATION_ID_KEY)
    if (savedConversationId) {
      setConversationId(savedConversationId)
      // 直接调用 loadHistoryMessages，不依赖 loadedConversationId
      loadHistoryMessages(savedConversationId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // 只在组件挂载时执行一次

  // 当 conversation_id 变化时，加载历史消息（只在首次设置或变化时加载）
  useEffect(() => {
    if (conversationId && conversationId !== loadedConversationId && !isLoadingHistory) {
      loadHistoryMessages(conversationId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId])

  const handleSendMessage = async (content: string, files?: ChatFile[]) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      files: files || []
    }
    
    setMessages(prev => [...prev, userMessage])
    setIsLoading(true)

    // 创建 AI 回复消息占位符
    const assistantMessageId = (Date.now() + 1).toString()
    const assistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
      isStreaming: true // 标记为流式消息
    }
    setMessages(prev => [...prev, assistantMessage])

    // 使用 useRef 来保持累积答案的引用，避免闭包问题
    const accumulatedAnswerRef = { current: '' }

    // 使用流式模式
    const abort = chatAgentStream(
      {
        query: content,
        conversation_id: conversationId,
        inputs: {},
        files: files || [],
        response_mode: 'streaming',
        user: DEFAULT_USER
      },
      {
        onChunk: (chunk) => {
          // 提取 task_id
          if (chunk.task_id) {
            setCurrentTaskId(chunk.task_id)
          }

          // 根据事件类型处理数据
          const eventType = chunk.event

          // 当 event 为 "message" 时，answer 内容不断追加
          if (eventType === 'message') {
            // 提取 message_id
            const messageId = chunk.message_id || chunk.id

            // answer 字段是累积的完整答案
            if (chunk.answer !== undefined && chunk.answer !== null) {
              // 使用 answer 字段（累积的完整答案）
              accumulatedAnswerRef.current += chunk.answer

              const currentAnswer = accumulatedAnswerRef.current

              // 更新消息内容，同时保存 message_id
              setMessages(prev => prev.map(msg =>
                msg.id === assistantMessageId
                  ? {
                    ...msg,
                    content: currentAnswer,
                    message_id: messageId || msg.message_id // 保存 message_id
                  }
                  : msg
              ))

              // 如果有内容，实时提取 HTML 和 MJML
              if (currentAnswer && currentAnswer.trim() !== '') {
                const extracted = extractContent(currentAnswer)
                setRenderContent(extracted)
              }
            } else if (messageId) {
              // 即使没有 answer，也保存 message_id
              setMessages(prev => prev.map(msg =>
                msg.id === assistantMessageId
                  ? { ...msg, message_id: messageId }
                  : msg
              ))
            }
          }
          // 当 event 为 "node_finished" 时，流式完成
          else if (eventType === 'node_finished' || eventType === 'workflow_finished') {
            // 确保最终内容已保存
            const finalAnswer = accumulatedAnswerRef.current

            if (finalAnswer) {
              setMessages(prev => prev.map(msg =>
                msg.id === assistantMessageId
                  ? { ...msg, content: finalAnswer, isStreaming: false }
                  : msg
              ))

              // 最终提取 HTML 和 MJML
              const extracted = extractContent(finalAnswer)
              setRenderContent(extracted)
            }
          }
          // 处理其他情况（兼容没有 event 字段的情况）
          else if (!eventType && chunk.answer !== undefined && chunk.answer !== null) {
            // 如果没有 event 字段，但有 answer，直接使用
            accumulatedAnswerRef.current = chunk.answer
            const currentAnswer = accumulatedAnswerRef.current

            setMessages(prev => prev.map(msg =>
              msg.id === assistantMessageId
                ? { ...msg, content: currentAnswer }
                : msg
            ))

            if (currentAnswer && currentAnswer.trim() !== '') {
              const extracted = extractContent(currentAnswer)
              setRenderContent(extracted)
            }
          }
        },
        onError: (error) => {
          console.error('Stream error:', error)
          // 异常时返回空内容，不显示错误消息
          setMessages(prev => prev.map(msg =>
            msg.id === assistantMessageId
              ? { ...msg, content: '', isStreaming: false }
              : msg
          ))
          setRenderContent({ html: null, mjml: null })
          setIsLoading(false)
          setCurrentTaskId(null)
          setStreamAbort(null)
        },
        onComplete: async (_taskId, convId) => {
          // 更新 conversation_id
          if (convId) {
            setConversationId(convId)
          }

          // 最终提取 HTML 和 MJML（使用 ref 中的最终值）
          const finalAnswer = accumulatedAnswerRef.current

          // 确保最终内容正确保存并标记流式完成
          setMessages(prev => {
            const updated = prev.map(msg =>
              msg.id === assistantMessageId
                ? {
                  ...msg,
                  content: finalAnswer || msg.content, // 如果 finalAnswer 为空，保留已有内容
                  isStreaming: false
                }
                : msg
            )

            return updated
          })

          // 获取当前消息的 message_id 并获取建议问题
          setMessages(prev => {
            const assistantMsg = prev.find(msg => msg.id === assistantMessageId)
            const messageId = assistantMsg?.message_id

            // 如果有 message_id，获取建议问题
            if (messageId) {
              getSuggestedQuestions({ 
                message_id: messageId,
                user: DEFAULT_USER 
              })
                .then(response => {
                  // 只有当有建议问题且不为空时才设置
                  if (response.data && Array.isArray(response.data) && response.data.length > 0) {
                    // 过滤掉空字符串
                    const validQuestions = response.data.filter(q => q && q.trim().length > 0)
                    if (validQuestions.length > 0) {
                      setMessages(prevMsgs => prevMsgs.map(msg =>
                        msg.id === assistantMessageId
                          ? { ...msg, suggestedQuestions: validQuestions }
                          : msg
                      ))
                    }
                  }
                })
                .catch(error => {
                  console.error('获取建议问题失败:', error)
                  // 静默失败，不影响主流程
                })
            }

            return prev
          })

          // 如果有内容，提取 HTML 和 MJML
          if (finalAnswer && finalAnswer.trim() !== '') {
            const extracted = extractContent(finalAnswer)
            setRenderContent(extracted)
          }

          setIsLoading(false)
          setCurrentTaskId(null)
          setStreamAbort(null)
        }
      }
    )

    setStreamAbort(() => abort)
  }

  const handleStopChat = async () => {
    // 先取消流式请求
    if (streamAbort) {
      streamAbort()
      setStreamAbort(null)
    }

    // 如果有 task_id，调用停止接口
    if (currentTaskId) {
      try {
        await stopChat(currentTaskId)
      } catch (error) {
        console.error('Stop chat error:', error)
      }
    }

    setIsLoading(false)
    setCurrentTaskId(null)
  }


  return (
    <div className="app-container">
      <div
        className="chat-wrapper"
        style={{ width: `${chatWidth}%` }}
      >
        <ChatPanel
          messages={messages}
          onSend={handleSendMessage}
          isLoading={isLoading}
          onStop={handleStopChat}
          canStop={isLoading && currentTaskId !== null}
          onSuggestedQuestionClick={(question) => handleSendMessage(question)}
        />
      </div>
      <Resizer
        onResize={setChatWidth}
        initialWidth={40}
        minWidth={25}
        maxWidth={75}
      />
      <div
        className="render-wrapper"
        style={{ width: `${100 - chatWidth}%` }}
      >
        <RenderArea content={renderContent} />
      </div>
    </div>
  )
}

export default App
