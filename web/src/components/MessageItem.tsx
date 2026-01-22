import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Message } from '../App'
import { useTypingEffect } from '../hooks/useTypingEffect'
import { submitFeedback } from '../services/api'
import './MessageItem.css'

interface MessageItemProps {
  message: Message
  enableTyping?: boolean // 是否启用打字效果
  isLoading?: boolean // 是否正在加载（用于流式消息显示光标）
  onFeedback?: (messageId: string, rating: 'like' | 'dislike') => void // 反馈回调
}

const MessageItem = ({ message, enableTyping = false, isLoading = false, onFeedback }: MessageItemProps) => {
  // 流式消息直接显示内容，不使用打字效果
  const isStreaming = message.isStreaming === true
  const shouldType = enableTyping && message.role === 'assistant' && !isStreaming
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false)
  const [feedbackStatus, setFeedbackStatus] = useState<'liked' | 'disliked' | null>(null)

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

  // 处理点赞/点踩
  const handleFeedback = async (rating: 'like' | 'dislike') => {
    if (!message.message_id || isSubmittingFeedback) return

    setIsSubmittingFeedback(true)
    try {
      await submitFeedback(message.message_id, { rating })
      setFeedbackStatus(rating === 'like' ? 'liked' : 'disliked')
      if (onFeedback) {
        onFeedback(message.message_id, rating)
      }
    } catch (error) {
      console.error('提交反馈失败:', error)
      alert('提交反馈失败，请稍后重试')
    } finally {
      setIsSubmittingFeedback(false)
    }
  }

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
        <div className="message-footer">
          <div className="message-time">
            {new Date(message.timestamp).toLocaleTimeString('zh-CN', {
              hour: '2-digit',
              minute: '2-digit'
            })}
          </div>
          {message.role === 'assistant' && message.message_id && (
            <div className="message-feedback">
              <button
                className={`feedback-btn like-btn ${feedbackStatus === 'liked' ? 'active' : ''}`}
                onClick={() => handleFeedback('like')}
                disabled={isSubmittingFeedback}
                title="点赞"
              >
                👍
              </button>
              <button
                className={`feedback-btn dislike-btn ${feedbackStatus === 'disliked' ? 'active' : ''}`}
                onClick={() => handleFeedback('dislike')}
                disabled={isSubmittingFeedback}
                title="点踩"
              >
                👎
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MessageItem
