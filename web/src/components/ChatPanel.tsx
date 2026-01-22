import { useRef, useEffect } from 'react'
import './ChatPanel.css'
import { Message } from '../App'
import ChatInput from './ChatInput'

interface ChatPanelProps {
  messages: Message[]
  onSend: (message: string) => void
}

const ChatPanel = ({ messages, onSend }: ChatPanelProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <h2>对话</h2>
      </div>
      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <p>开始对话吧...</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`chat-message ${message.role}`}
            >
              <div className="message-avatar">
                {message.role === 'user' ? '👤' : '🤖'}
              </div>
              <div className="message-content">
                <div className="message-text">{message.content}</div>
                <div className="message-time">
                  {new Date(message.timestamp).toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="chat-input-wrapper">
        <ChatInput onSend={onSend} />
      </div>
    </div>
  )
}

export default ChatPanel
