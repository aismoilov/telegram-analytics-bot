const apiClient = require('../../lib/apiClient');

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { action } = req.query;

  if (action === 'analyzeUser') {
    try {
      const { username } = req.body;

      if (!username) {
        return res.status(400).json({ error: 'Username обязателен' });
      }

      const data = await apiClient.post('/api/analyze', { username });

      return res.status(200).json(data);

    } catch (error) {
      console.error('analyzeUser error:', error);
      return res.status(error.status || 500).json({ 
        error: error.error || 'Ошибка соединения с сервером бота',
        details: error.details || error.message 
      });
    }
  }

  return res.status(400).json({ error: 'Invalid action' });
}
