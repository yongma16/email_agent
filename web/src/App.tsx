import { useState, useEffect } from 'react'
import './App.css'
import ChatPanel from './components/ChatPanel'
import RenderArea from './components/RenderArea'
import Resizer from './components/Resizer'
import EmailInput from './components/EmailInput'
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
const USER_EMAIL_KEY = 'email_agent_user_email'

function App() {
  // 从 localStorage 读取用户邮箱
  const [userEmail, setUserEmail] = useState<string>(() => {
    return localStorage.getItem(USER_EMAIL_KEY) || ''
  })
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
      const response = await getMessages({ conversation_id: convId, user: userEmail })

      // 将 Dify 消息转换为前端消息格式
      const historyMessages: Message[] = []

      // 如果返回数据为空，说明没有历史消息
      if (!response.data || response.data.length === 0) {
        // 没有历史消息时，清空 conversation_id，这样初始对话就不会传递
        setConversationId('')
        localStorage.removeItem(CONVERSATION_ID_KEY)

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

        // 如果有历史消息，设置 conversation_id（用于后续对话）
        // 只有当 conversationId 为空或不同时才更新，避免重复触发
        if (!conversationId || conversationId !== convId) {
          setConversationId(convId)
        }
      }

      // 按时间戳排序（从旧到新）
      historyMessages.sort((a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      )

      setMessages(historyMessages)
      setLoadedConversationId(convId)

      // 如果有历史消息，设置 conversation_id（用于后续对话）
      // 如果没有历史消息，已经在上面清空了
      if (response.data && response.data.length > 0) {
        // 只有当有历史消息时才设置 conversation_id
        // 如果当前 conversationId 为空或不同，才更新（避免重复触发）
        if (!conversationId || conversationId !== convId) {
          setConversationId(convId)
        }
      }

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
  // 注意：只有在有 userEmail 的情况下才加载历史消息（新用户没有 conversation_id，不会触发）
  useEffect(() => {
    // 如果没有用户邮箱，不加载历史消息（新用户）
    if (!userEmail) return

    const savedConversationId = localStorage.getItem(CONVERSATION_ID_KEY)
    if (savedConversationId && savedConversationId.trim().length > 0) {
      // 直接调用 loadHistoryMessages，不设置 conversationId，避免触发另一个 useEffect
      // 这样只会请求一次
      loadHistoryMessages(savedConversationId).then(() => {
        // 加载完成后，loadHistoryMessages 内部会处理 conversation_id 的设置或清空
      }).catch(() => {
        // 如果加载失败，清空 conversation_id
        setConversationId('')
        localStorage.removeItem(CONVERSATION_ID_KEY)
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail]) // 依赖 userEmail，当用户输入邮箱后才加载历史消息

  // 当 conversation_id 变化时，加载历史消息（只在首次设置或变化时加载）
  // 注意：初始化时不会触发这个，因为初始化时直接调用 loadHistoryMessages，不设置 conversationId
  // 注意：对话进行中（isLoading）时不要加载历史消息，避免覆盖当前对话
  // 注意：对话完成后设置 conversation_id 时，不要立即加载历史消息（因为当前对话已经在消息列表中了）
  // 只有在用户手动切换对话或刷新页面时才加载历史消息
  useEffect(() => {
    // 只有在以下情况才加载历史消息：
    // 1. 有 conversation_id
    // 2. 不是当前已加载的 conversation_id
    // 3. 不在加载历史消息中
    // 4. 不在对话进行中
    // 5. 有用户邮箱
    if (conversationId &&
      conversationId !== loadedConversationId &&
      !isLoadingHistory &&
      !isLoading &&
      userEmail) {
      // 只有在初始化时（loadedConversationId 为空）才加载历史消息
      // 对话完成后设置 conversation_id 不会触发加载（因为 loadedConversationId 已经设置）
      if (!loadedConversationId) {
        loadHistoryMessages(conversationId)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId])

  // 处理邮箱提交
  const handleEmailSubmit = (email: string) => {
    setUserEmail(email)
    localStorage.setItem(USER_EMAIL_KEY, email)
  }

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

    // 判断是否是首次对话：如果当前消息列表只有刚添加的用户消息和 assistant 占位符，说明是首次对话
    // 首次对话时不传递 conversation_id，只传递 user
    const isFirstMessage = messages.length === 0 ||
      (messages.length === 1 && messages[0].role === 'assistant' && !messages[0].content)

    // 使用流式模式
    // 首次对话时不传递 conversation_id，后续对话才传递用于连续对话
    const abort = chatAgentStream(
      {
        query: content,
        // 首次对话时不传递 conversation_id，只传递 user
        conversation_id: isFirstMessage ? undefined : (conversationId || undefined),
        inputs: {},
        files: files || [],
        response_mode: 'streaming',
        user: userEmail
      },
      {
        onChunk: (chunk) => {
          // 提取 task_id
          if (chunk.task_id) {
            setCurrentTaskId(chunk.task_id)
          }

          // 提取 conversation_id 但不立即设置，避免在对话进行中触发历史消息加载
          // conversation_id 会在 onComplete 中统一设置，避免覆盖当前对话
          // if (chunk.conversation_id) {
          //   setConversationId(chunk.conversation_id)
          // }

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
          // 注意：这里设置 conversation_id 不会触发历史消息加载，因为：
          // 1. isLoading 在设置 conversation_id 前可能还是 true（但会在 finally 中设置为 false）
          // 2. 我们会在设置 conversation_id 前先设置 loadedConversationId，避免触发 useEffect
          if (convId) {
            // 先设置 loadedConversationId，避免触发历史消息加载
            setLoadedConversationId(convId)
            // 然后设置 conversation_id（用于后续对话）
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
                user: userEmail 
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


  // 如果未输入邮箱，显示邮箱输入界面
  if (!userEmail) {
    return <EmailInput onSubmit={handleEmailSubmit} />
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
          userEmail={userEmail}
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
