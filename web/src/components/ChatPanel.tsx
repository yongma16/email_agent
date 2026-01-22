import { useRef, useEffect, useState } from 'react'
import './ChatPanel.css'
import { Message } from '../App'
import ChatInput from './ChatInput'
import MessageItem from './MessageItem'

import { ChatFile } from '../services/api'

interface ChatPanelProps {
  messages: Message[]
  onSend: (message: string, files?: ChatFile[]) => void
  isLoading?: boolean
  onStop?: () => void
  canStop?: boolean
  onSuggestedQuestionClick?: (question: string) => void
  userEmail?: string
}

const ChatPanel = ({ messages, onSend, isLoading = false, onStop, canStop = false, onSuggestedQuestionClick, userEmail }: ChatPanelProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [typingMessageIds, setTypingMessageIds] = useState<Set<string>>(new Set())

  // 当新消息添加时，如果是 assistant 消息且不是流式消息，启用打字效果
  // 但历史消息（时间戳距离现在超过 3 秒）不应该有打字效果
  useEffect(() => {
    const lastMessage = messages[messages.length - 1]
    if (lastMessage && 
        lastMessage.role === 'assistant' && 
        !lastMessage.isStreaming && 
        !typingMessageIds.has(lastMessage.id) &&
        lastMessage.content && 
        lastMessage.content.trim().length > 0) {
      // 检查消息是否是历史消息：如果时间戳距离现在超过 3 秒，认为是历史消息
      const messageTime = new Date(lastMessage.timestamp).getTime()
      const now = Date.now()
      const timeDiff = now - messageTime
      
      // 只有新消息（3 秒内创建）且有内容时才启用打字效果
      // 历史消息（超过 3 秒）不应用打字效果
      if (timeDiff < 3000) {
        setTypingMessageIds(prev => new Set(prev).add(lastMessage.id))
      }
    }
  }, [messages, typingMessageIds])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <h2>对话</h2>
        {canStop && onStop && (
          <button 
            className="stop-button"
            onClick={onStop}
            title="停止 AI 响应"
          >
            ⏹ 停止
          </button>
        )}
      </div>
      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <p>开始对话吧...</p>
          </div>
        ) : (
          messages.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              enableTyping={typingMessageIds.has(message.id)}
              isLoading={isLoading && message.isStreaming === true}
              onSuggestedQuestionClick={onSuggestedQuestionClick}
            />
          ))
        )}
        {/* 只有在没有流式消息时才显示加载占位符 */}
        {isLoading && !messages.some(msg => msg.isStreaming) && (
          <div className="chat-message assistant">
            <div className="message-avatar">🤖</div>
            <div className="message-content">
              <div className="message-text loading">
                <span className="loading-dots">
                  <span>.</span><span>.</span><span>.</span>
                </span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="chat-input-wrapper">
        <ChatInput onSend={onSend} disabled={false} userEmail={userEmail} />
      </div>
    </div>
  )
}

export default ChatPanel
