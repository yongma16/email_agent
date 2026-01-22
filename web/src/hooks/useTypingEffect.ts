import { useState, useEffect, useRef } from 'react'

interface UseTypingEffectOptions {
    text: string
    speed?: number // 每个字符的延迟时间（毫秒）
    enabled?: boolean // 是否启用打字效果
}

/**
 * 打字效果 Hook
 * 逐字显示文本内容
 */
export function useTypingEffect({
    text,
    speed = 30,
    enabled = true
}: UseTypingEffectOptions) {
    const [displayedText, setDisplayedText] = useState('')
    const [isTyping, setIsTyping] = useState(false)
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    useEffect(() => {
        if (!enabled) {
            setDisplayedText(text)
            setIsTyping(false)
            return
        }

        // 重置状态
        setDisplayedText('')
        setIsTyping(true)

        let currentIndex = 0

        const typeNextChar = () => {
            if (currentIndex < text.length) {
                setDisplayedText(text.slice(0, currentIndex + 1))
                currentIndex++
                timeoutRef.current = setTimeout(typeNextChar, speed)
            } else {
                setIsTyping(false)
            }
        }

        // 开始打字
        typeNextChar()

        // 清理函数
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current)
            }
        }
    }, [text, speed, enabled])

    return { displayedText, isTyping }
}
