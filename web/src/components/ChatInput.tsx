import { useState, useRef } from 'react'
import './ChatInput.css'
import { uploadFile } from '../services/api'

import { ChatFile } from '../services/api'

interface ChatInputProps {
  onSend: (message: string, files?: ChatFile[]) => void
  disabled?: boolean
}

interface UploadedFile {
  sourceUrl: string
  filename: string
  preview?: string
}

const ChatInput = ({ onSend, disabled = false }: ChatInputProps) => {
  const [message, setMessage] = useState('')
  const [selectedModel, setSelectedModel] = useState('GPT 41')
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (message.trim() || uploadedFiles.length > 0) {
      // 将上传的文件转换为 ChatFile 格式
      const files: ChatFile[] = uploadedFiles
        .filter(f => f.sourceUrl)
        .map(f => ({
          type: 'image' as const,
          transfer_method: 'remote_url' as const,
          url: f.sourceUrl
        }))
      
      onSend(message, files.length > 0 ? files : undefined)
      setMessage('')
      setUploadedFiles([])
    }
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    // 只处理图片文件
    const imageFiles = Array.from(files).filter(file => 
      file.type.startsWith('image/')
    )

    if (imageFiles.length === 0) {
      alert('请选择图片文件（jpg, png, gif 等）')
      return
    }

    setIsUploading(true)

    try {
      const uploadPromises = imageFiles.map(async (file) => {
        try {
          const response = await uploadFile(file)
          if (response.success && response.results.length > 0) {
            const result = response.results[0]
            // 优先使用 source_url，如果没有则使用 url
            const sourceUrl = result.data?.source_url || result.data?.url || ''
            
            if (!sourceUrl) {
              throw new Error('未获取到文件 URL')
            }
            
            // 创建预览 URL
            const preview = URL.createObjectURL(file)
            
            return {
              sourceUrl,
              filename: result.filename,
              preview
            }
          }
          throw new Error('上传失败')
        } catch (error) {
          console.error('Upload error:', error)
          alert(`文件 ${file.name} 上传失败: ${error instanceof Error ? error.message : '未知错误'}`)
          return null
        }
      })

      const results = await Promise.all(uploadPromises)
      const successful = results.filter((f): f is UploadedFile => f !== null)
      setUploadedFiles(prev => [...prev, ...successful])
    } catch (error) {
      console.error('Upload error:', error)
      alert('上传失败，请稍后重试')
    } finally {
      setIsUploading(false)
      // 清空文件输入
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleRemoveFile = (index: number) => {
    const file = uploadedFiles[index]
    if (file.preview) {
      URL.revokeObjectURL(file.preview)
    }
    setUploadedFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleFileButtonClick = () => {
    fileInputRef.current?.click()
  }

  return (
    <div className="chat-input-container">
      {uploadedFiles.length > 0 && (
        <div className="uploaded-files-preview">
          {uploadedFiles.map((file, index) => (
            <div key={index} className="uploaded-file-item">
              {file.preview && (
                <img 
                  src={file.preview} 
                  alt={file.filename}
                  className="uploaded-file-preview"
                />
              )}
              <span className="uploaded-file-name" title={file.filename}>
                {file.filename}
              </span>
              <button
                type="button"
                className="remove-file-btn"
                onClick={() => handleRemoveFile(index)}
                title="移除"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      <form onSubmit={handleSubmit} className="chat-input-form">
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          multiple
          onChange={handleFileSelect}
          style={{ display: 'none' }}
          disabled={disabled || isUploading}
        />
        <input
          type="text"
          className="chat-input"
          placeholder={disabled ? "正在处理..." : isUploading ? "上传中..." : "输入您的消息..."}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={disabled || isUploading}
        />
        <div className="chat-actions">
          {/* <select
            className="model-select"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={disabled}
          >
            <option>GPT 41</option>
            <option>GPT 4</option>
            <option>GPT 3.5</option>
          </select> */}
          <button 
            type="button" 
            className="action-btn" 
            title="上传图片"
            onClick={handleFileButtonClick}
            disabled={disabled || isUploading}
          >
            📷
          </button>
          {/* <button type="button" className="action-btn" title="选择元素">
            🎯
          </button> */}
          {/* <button type="button" className="action-btn" title="语音输入">
            🎤
          </button> */}
          <button type="submit" className="action-btn send-btn" title="发送" disabled={disabled || isUploading}>
            ↑
          </button>
        </div>
      </form>
    </div>
  )
}

export default ChatInput
