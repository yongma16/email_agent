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
}

const ChatPanel = ({ messages, onSend, isLoading = false, onStop, canStop = false }: ChatPanelProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [typingMessageIds, setTypingMessageIds] = useState<Set<string>>(new Set())

  // 当新消息添加时，如果是 assistant 消息且不是流式消息，启用打字效果
  useEffect(() => {
    const lastMessage = messages[messages.length - 1]
    if (lastMessage && 
        lastMessage.role === 'assistant' && 
        !lastMessage.isStreaming && 
        !typingMessageIds.has(lastMessage.id)) {
      setTypingMessageIds(prev => new Set(prev).add(lastMessage.id))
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
        <ChatInput onSend={onSend} disabled={isLoading} />
      </div>
    </div>
  )
}

export default ChatPanel
