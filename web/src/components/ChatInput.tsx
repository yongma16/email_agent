import { useState } from 'react'
import './ChatInput.css'

interface ChatInputProps {
  onSend: (message: string) => void
}

const ChatInput = ({ onSend }: ChatInputProps) => {
  const [message, setMessage] = useState('')
  const [selectedModel, setSelectedModel] = useState('GPT 41')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (message.trim()) {
      onSend(message)
      setMessage('')
    }
  }

  return (
    <div className="chat-input-container">
      <form onSubmit={handleSubmit} className="chat-input-form">
        <input
          type="text"
          className="chat-input"
          placeholder="输入您的消息..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <div className="chat-actions">
          <select 
            className="model-select"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
          >
            <option>GPT 41</option>
            <option>GPT 4</option>
            <option>GPT 3.5</option>
          </select>
          <button type="button" className="action-btn" title="选择元素">
            🎯
          </button>
          <button type="button" className="action-btn" title="语音输入">
            🎤
          </button>
          <button type="submit" className="action-btn send-btn" title="发送">
            ↑
          </button>
        </div>
      </form>
    </div>
  )
}

export default ChatInput
