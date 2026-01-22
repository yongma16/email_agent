import ReactMarkdown from 'react-markdown'
import { Message } from '../App'
import { useTypingEffect } from '../hooks/useTypingEffect'
import './MessageItem.css'

interface MessageItemProps {
  message: Message
  enableTyping?: boolean // 是否启用打字效果
  isLoading?: boolean // 是否正在加载（用于流式消息显示光标）
}

const MessageItem = ({ message, enableTyping = false, isLoading = false }: MessageItemProps) => {
  // 流式消息直接显示内容，不使用打字效果
  const isStreaming = message.isStreaming === true
  const shouldType = enableTyping && message.role === 'assistant' && !isStreaming

  const { displayedText, isTyping } = useTypingEffect({
    text: message.content,
    speed: 15, // 每个字符延迟 15ms，可以调整速度
    enabled: shouldType
  })

  // 流式消息直接显示内容（因为已经是流式接收的），非流式消息根据 enableTyping 决定
  const displayContent = isStreaming ? message.content : (shouldType ? displayedText : message.content)
  // 流式消息在接收过程中显示光标，非流式消息在打字时显示光标
  const showCursor = isStreaming ? isLoading : (shouldType && isTyping)
  const hasImages = message.files && message.files.length > 0

  return (
    <div className={`chat-message ${message.role}`}>
      <div className="message-avatar">
        {message.role === 'user' ? '👤' : '🤖'}
      </div>
      <div className="message-content">
        {hasImages && (
          <div className="message-images">
            {message.files!.map((file, index) => (
              file.type === 'image' && (
                <div key={index} className="message-image-item">
                  <img
                    src={file.url}
                    alt={`上传的图片 ${index + 1}`}
                    className="message-image"
                    loading="lazy"
                  />
                </div>
              )
            ))}
          </div>
        )}
        {displayContent && (
          <div className="message-text markdown-content">
            <ReactMarkdown>{displayContent}</ReactMarkdown>
            {showCursor && <span className="typing-cursor">|</span>}
          </div>
        )}
        <div className="message-time">
          {new Date(message.timestamp).toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit'
          })}
        </div>
      </div>
    </div>
  )
}

export default MessageItem
