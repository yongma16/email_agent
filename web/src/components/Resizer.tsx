import { useRef } from 'react'
import './Resizer.css'

interface ResizerProps {
  onResize: (width: number) => void
  initialWidth?: number
  minWidth?: number
  maxWidth?: number
}

const Resizer = ({ onResize, minWidth = 25, maxWidth = 75 }: ResizerProps) => {
  const isDraggingRef = useRef(false)

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    isDraggingRef.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return

      const containerWidth = window.innerWidth
      const newWidth = (e.clientX / containerWidth) * 100

      // 限制在最小和最大宽度之间
      const clampedWidth = Math.max(minWidth, Math.min(maxWidth, newWidth))
      onResize(clampedWidth)
    }

    const handleMouseUp = () => {
      isDraggingRef.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  return (
    <div
      className="resizer"
      onMouseDown={handleMouseDown}
    >
      <div className="resizer-handle" />
    </div>
  )
}

export default Resizer
