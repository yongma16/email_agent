import { useState, FormEvent } from 'react'
import './EmailInput.css'

interface EmailInputProps {
    onSubmit: (email: string) => void
}

const EmailInput = ({ onSubmit }: EmailInputProps) => {
    const [email, setEmail] = useState('')
    const [error, setError] = useState('')

    const validateEmail = (email: string): boolean => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        return emailRegex.test(email)
    }

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault()
        setError('')

        const trimmedEmail = email.trim()

        if (!trimmedEmail) {
            setError('请输入邮箱地址')
            return
        }

        if (!validateEmail(trimmedEmail)) {
            setError('请输入有效的邮箱地址')
            return
        }

        onSubmit(trimmedEmail)
    }

    return (
        <div className="email-input-container">
            <div className="email-input-box">
                <h2>欢迎使用邮件助手</h2>
                <p className="email-input-desc">请输入您的邮箱地址以开始使用</p>
                <form onSubmit={handleSubmit} className="email-input-form">
                    <div className="email-input-group">
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value)
                                setError('')
                            }}
                            placeholder="请输入您的邮箱地址"
                            className="email-input-field"
                            autoFocus
                        />
                        {error && <div className="email-input-error">{error}</div>}
                    </div>
                    <button type="submit" className="email-input-submit">
                        开始使用
                    </button>
                </form>
            </div>
        </div>
    )
}

export default EmailInput
