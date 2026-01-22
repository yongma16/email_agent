import { useState } from 'react'
import './MainContent.css'
import { Message } from '../App'

interface MainContentProps {
  messages: Message[]
  activeTab: 'thinking' | 'plan' | 'files'
  onTabChange: (tab: 'thinking' | 'plan' | 'files') => void
}

const MainContent = ({ messages, activeTab, onTabChange }: MainContentProps) => {
  const [taskDescription] = useState('生成一个王者荣耀李白影响介绍邮件 html 用来给用户发送邮件信息')

  const tabs = [
    { id: 'thinking' as const, label: 'Thinking' },
    { id: 'plan' as const, label: '✔ Plan' },
    { id: 'files' as const, label: '<> Files' }
  ]

  const currentTime = new Date().toLocaleString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })

  return (
    <div className="main-content">
      <div className="toolbar">
        <button className="toolbar-btn"><> 代码</button>
        <button className="toolbar-btn">◎ 预览</button>
        <button className="toolbar-btn">↻</button>
        <button className="toolbar-btn">🐙</button>
        <button className="toolbar-btn">部署</button>
        <button className="toolbar-btn">分享</button>
      </div>

      <div className="task-banner">
        {taskDescription}
      </div>

      <div className="ai-response-section">
        <div className="ai-header">
          <span className="ai-title">email AI</span>
          <span className="ai-time">{currentTime}</span>
        </div>

        <div className="tabs">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => onTabChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="tab-content">
          {activeTab === 'plan' && (
            <div className="plan-content">
              <p>用户请求生成一个关于王者荣耀李白影响的HTML邮件，用于发送给用户。</p>
              <p>背景：李白是王者荣耀中的英雄角色，在游戏内外都有一定影响力。</p>
              <p>邮件内容应包括：</p>
              <ul>
                <li>李白的简要介绍</li>
                <li>英雄特点</li>
                <li>游戏内地位</li>
                <li>文化/玩家社区影响</li>
              </ul>
            </div>
          )}
          {activeTab === 'thinking' && (
            <div className="thinking-content">
              <p>思考过程...</p>
            </div>
          )}
          {activeTab === 'files' && (
            <div className="files-content">
              <p>文件列表...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MainContent
