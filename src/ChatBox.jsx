import { useState, useRef, useEffect } from 'react'

export default function ChatBox() {
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState([])
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const askQuestion = async () => {
    const q = question.trim()
    if (!q || loading) return

    setQuestion('')
    setLoading(true)
    setMessages((prev) => [...prev, { role: 'user', text: q }])

    try {
      const res = await fetch('http://localhost:8000/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.detail || 'Failed to get answer')
      }

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.answer, sources: data.sources },
      ])
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'error', text: err.message }])
    } finally {
      setLoading(false)
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      askQuestion()
    }
  }

  return (
    <div className="chatbox">
      <h1>Ask Your Documents</h1>
      <p className="subtitle">Upload files above, then ask questions about them</p>

      {messages.length > 0 && (
        <div className="chat-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`chat-message ${msg.role}`}>
              <div className="message-label">
                {msg.role === 'user' ? 'You' : msg.role === 'error' ? 'Error' : 'Assistant'}
              </div>
              <div className="message-text">{msg.text}</div>
              {msg.sources && msg.sources.length > 0 && (
                <div className="message-sources">
                  Sources: {msg.sources.join(', ')}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="chat-message assistant">
              <div className="message-label">Assistant</div>
              <div className="thinking-dots">
                <span /><span /><span />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      )}

      {messages.length === 0 && !loading && (
        <div className="chat-empty">
          No conversation yet — upload files and ask a question
        </div>
      )}

      <div className="chat-input-row">
        <textarea
          className="chat-input"
          placeholder="Ask a question… (Enter to send, Shift+Enter for newline)"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          disabled={loading}
        />
        <button
          className="chat-send"
          onClick={askQuestion}
          disabled={!question.trim() || loading}
        >
          {loading ? '…' : 'Ask'}
        </button>
      </div>

      {messages.length > 0 && (
        <button className="clear-btn" style={{ marginTop: 8 }} onClick={() => setMessages([])}>
          Clear chat
        </button>
      )}
    </div>
  )
}
