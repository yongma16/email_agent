import { useState } from 'react'
import './RenderArea.css'

interface RenderAreaProps {
  content: { html: string | null; mjml: string | null }
}

const RenderArea = ({ content }: RenderAreaProps) => {
  const [viewMode, setViewMode] = useState<'preview' | 'html' | 'mjml'>('preview')
  const hasContent = content.html || content.mjml

  // 导出 HTML 文件
  const handleExportHTML = () => {
    const htmlToExport = content.html || ''
    if (!htmlToExport) {
      alert('没有可导出的 HTML 内容')
      return
    }

    // 确保是完整的 HTML 文档
    let fullHTML = htmlToExport
    if (!htmlToExport.includes('<!DOCTYPE') && !htmlToExport.includes('<html')) {
      fullHTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Email Template</title>
</head>
<body>
${htmlToExport}
</body>
</html>`
    }

    const blob = new Blob([fullHTML], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `email-template-${Date.now()}.html`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // 导出 MJML 文件
  const handleExportMJML = () => {
    const mjmlToExport = content.mjml || ''
    if (!mjmlToExport) {
      alert('没有可导出的 MJML 内容')
      return
    }

    const blob = new Blob([mjmlToExport], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `email-template-${Date.now()}.mjml`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // 复制到剪贴板
  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text).then(() => {
      alert(`${type} 已复制到剪贴板`)
    }).catch(() => {
      alert('复制失败，请手动复制')
    })
  }

  return (
    <div className="render-area">
      <div className="render-header">
        <h2>渲染结果</h2>
        {hasContent && (
          <div className="render-header-actions">
            <div className="render-toolbar">
              <button 
                className={`render-mode-btn ${viewMode === 'preview' ? 'active' : ''}`}
                onClick={() => setViewMode('preview')}
              >
                预览
              </button>
              {content.html && (
                <button 
                  className={`render-mode-btn ${viewMode === 'html' ? 'active' : ''}`}
                  onClick={() => setViewMode('html')}
                >
                  HTML
                </button>
              )}
              {content.mjml && (
                <button 
                  className={`render-mode-btn ${viewMode === 'mjml' ? 'active' : ''}`}
                  onClick={() => setViewMode('mjml')}
                >
                  MJML
                </button>
              )}
            </div>
            <div className="export-buttons">
              {content.html && (
                <button 
                  className="export-btn"
                  onClick={handleExportHTML}
                  title="导出 HTML 文件"
                >
                  📥 HTML
                </button>
              )}
              {content.mjml && (
                <button 
                  className="export-btn"
                  onClick={handleExportMJML}
                  title="导出 MJML 文件"
                >
                  📥 MJML
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      {!hasContent ? (
        <div className="render-placeholder">
          <p>渲染区域</p>
          <p className="hint">HTML/MJML 内容将在这里预览</p>
        </div>
      ) : (
        <div className="render-content">
          {viewMode === 'preview' && content.html && (
            <div className="preview-wrapper">
              <div 
                className="html-preview" 
                dangerouslySetInnerHTML={{ __html: content.html }}
              />
            </div>
          )}
          {viewMode === 'html' && content.html && (
            <div className="code-wrapper">
              <div className="code-header">
                <span>HTML 代码</span>
                <button 
                  className="copy-btn"
                  onClick={() => handleCopy(content.html!, 'HTML')}
                  title="复制 HTML"
                >
                  📋 复制
                </button>
              </div>
              <pre className="code-content">{content.html}</pre>
            </div>
          )}
          {viewMode === 'mjml' && content.mjml && (
            <div className="code-wrapper">
              <div className="code-header">
                <span>MJML 代码</span>
                <button 
                  className="copy-btn"
                  onClick={() => handleCopy(content.mjml!, 'MJML')}
                  title="复制 MJML"
                >
                  📋 复制
                </button>
              </div>
              <pre className="code-content">{content.mjml}</pre>
            </div>
          )}
          {viewMode === 'preview' && !content.html && content.mjml && (
            <div className="render-placeholder">
              <p>MJML 预览需要转换为 HTML</p>
              <p className="hint">请切换到 MJML 标签查看代码，或使用 MJML 转换工具</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default RenderArea
