import { useState } from 'react'
import './App.css'
import ChatPanel from './components/ChatPanel'
import RenderArea from './components/RenderArea'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  type?: 'thinking' | 'plan' | 'files'
}

function App() {
  const [messages, setMessages] = useState<Message[]>([])
  const [renderContent, setRenderContent] = useState<string>('')

  const handleSendMessage = (content: string) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date().toISOString()
    }
    
    setMessages(prev => [...prev, userMessage])
    
    // 模拟AI响应
    setTimeout(() => {
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: '这是AI的回复内容...',
        timestamp: new Date().toISOString()
      }
      setMessages(prev => [...prev, assistantMessage])
      
      // 如果消息包含HTML生成请求，设置渲染内容
      if (content.toLowerCase().includes('html') || content.toLowerCase().includes('邮件')) {
        const sampleHTML = `
          <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
            <h1 style="color: #333; text-align: center;">王者荣耀李白影响介绍</h1>
            <p style="line-height: 1.6; color: #666;">这是生成的HTML邮件内容...</p>
          </div>
        `
        setRenderContent(sampleHTML)
      }
    }, 500)
  }

  return (
    <div className="app-container">
      <div className="chat-wrapper">
        <ChatPanel messages={messages} onSend={handleSendMessage} />
      </div>
      <div className="render-wrapper">
        <RenderArea content={renderContent} />
      </div>
    </div>
  )
}

export default App
