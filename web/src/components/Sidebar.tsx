import './Sidebar.css'

const Sidebar = () => {
  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">LIBRA</div>
        <div className="sidebar-title">
          <span>Libra AI</span>
          <div className="sidebar-nav-icons">
            <button className="icon-btn">←</button>
            <button className="icon-btn">→</button>
            <button className="icon-btn">↻</button>
            <button className="icon-btn">/</button>
          </div>
        </div>
      </div>
      <div className="sidebar-content">
        {/* 文件浏览器内容可以在这里添加 */}
      </div>
    </div>
  )
}

export default Sidebar
