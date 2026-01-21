import { useState } from 'react'
import AnalyzeForm from '../components/AnalyzeForm'
import AnalyzeResult from '../components/AnalyzeResult'

export default function Home() {
  const [username, setUsername] = useState('')
  const [analysis, setAnalysis] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!username.trim()) {
      setError('Введите username')
      return
    }

    setLoading(true)
    setError('')
    setAnalysis('')

    try {
      const response = await fetch('/api/user?action=analyzeUser', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username: username.trim() }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Произошла ошибка')
        return
      }

      setAnalysis(data.analysis)
    } catch (err) {
      setError('Ошибка соединения с сервером')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="home">
      <div className="home__container">
        <h1 className="home__title">
          Telegram Analytics Bot
        </h1>
        <p className="home__description">
          Анализ пользователей с помощью AI
        </p>

        <AnalyzeForm
          username={username}
          loading={loading}
          onUsernameChange={setUsername}
          onSubmit={handleSubmit}
        />

        <AnalyzeResult
          error={error}
          analysis={analysis}
        />
      </div>
    </div>
  )
}

