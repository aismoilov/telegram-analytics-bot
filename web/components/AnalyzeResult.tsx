interface AnalyzeResultProps {
  error?: string
  analysis?: string
}

export default function AnalyzeResult({ error, analysis }: AnalyzeResultProps) {
  if (error) {
    return (
      <div className="analyze-result analyze-result_error">
        <p className="analyze-result__text">{error}</p>
      </div>
    )
  }

  if (analysis) {
    return (
      <div className="analyze-result analyze-result_success">
        <pre className="analyze-result__text">{analysis}</pre>
      </div>
    )
  }

  return null
}
