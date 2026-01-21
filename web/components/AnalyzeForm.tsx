interface AnalyzeFormProps {
  username: string
  loading: boolean
  onUsernameChange: (value: string) => void
  onSubmit: (e: React.FormEvent) => void
}

export default function AnalyzeForm({ username, loading, onUsernameChange, onSubmit }: AnalyzeFormProps) {
  return (
    <form
      className="analyze-form"
      onSubmit={onSubmit}
    >
      <div className="analyze-form__group">
        <input
          type="text"
          className="analyze-form__input"
          placeholder="Введите username (например: @john_doe)"
          value={username}
          onChange={(e) => onUsernameChange(e.target.value)}
          disabled={loading}
        />
      </div>

      <button
        type="submit"
        className="analyze-form__button"
        disabled={loading}
      >
        {loading ? 'Анализирую...' : 'Анализировать'}
      </button>
    </form>
  )
}
