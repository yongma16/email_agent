import { useState } from 'react'
import './App.css'
import ChatPanel from './components/ChatPanel'
import RenderArea from './components/RenderArea'
import Resizer from './components/Resizer'
import { chatAgentStream, extractContent, stopChat } from './services/api'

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
}

function App() {
  const [messages, setMessages] = useState<Message[]>([])
  const [renderContent, setRenderContent] = useState<{ html: string | null; mjml: string | null }>({ html: null, mjml: null })
  const [isLoading, setIsLoading] = useState(false)
  const [conversationId, setConversationId] = useState<string>('')
  const [chatWidth, setChatWidth] = useState<number>(40) // 初始宽度 40%
  const [currentTaskId, setCurrentTaskId] = useState<string | null>(null)
  const [streamAbort, setStreamAbort] = useState<(() => void) | null>(null)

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
        response_mode: 'streaming'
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
          const errorMessage = error.message || '请求失败，请稍后重试'

          setMessages(prev => prev.map(msg =>
            msg.id === assistantMessageId
              ? { ...msg, content: `错误: ${errorMessage}` }
              : msg
          ))
          setRenderContent({ html: null, mjml: null })
          setIsLoading(false)
          setCurrentTaskId(null)
          setStreamAbort(null)
        },
        onComplete: (_taskId, convId) => {
          // 更新 conversation_id
          if (convId) {
            setConversationId(convId)
          }

          // 最终提取 HTML 和 MJML（使用 ref 中的最终值）
          const finalAnswer = accumulatedAnswerRef.current

          // 确保最终内容正确保存并标记流式完成
          setMessages(prev => prev.map(msg =>
            msg.id === assistantMessageId 
              ? {
                ...msg,
                content: finalAnswer || msg.content, // 如果 finalAnswer 为空，保留已有内容
                isStreaming: false
              }
              : msg
          ))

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
