import { useState } from 'react'
import './RenderArea.css'

interface RenderAreaProps {
  content: string
}

const RenderArea = ({ content }: RenderAreaProps) => {
  const [viewMode, setViewMode] = useState<'html' | 'preview'>('preview')

  return (
    <div className="render-area">
      <div className="render-header">
        <h2>HTML 渲染结果</h2>
        {content && (
          <div className="render-toolbar">
            <button 
              className={`render-mode-btn ${viewMode === 'html' ? 'active' : ''}`}
              onClick={() => setViewMode('html')}
            >
              HTML
            </button>
            <button 
              className={`render-mode-btn ${viewMode === 'preview' ? 'active' : ''}`}
              onClick={() => setViewMode('preview')}
            >
              预览
            </button>
          </div>
        )}
      </div>
      {!content ? (
        <div className="render-placeholder">
          <p>渲染区域</p>
          <p className="hint">HTML内容将在这里预览</p>
        </div>
      ) : (
        <div className="render-content">
          {viewMode === 'html' ? (
            <pre className="html-code">{content}</pre>
          ) : (
            <div 
              className="html-preview" 
              dangerouslySetInnerHTML={{ __html: content }}
            />
          )}
        </div>
      )}
    </div>
  )
}

export default RenderArea
