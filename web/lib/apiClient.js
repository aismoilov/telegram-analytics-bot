const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:3001';

class ApiClient {
  async post(endpoint, data) {
    const response = await fetch(`${BOT_API_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      throw { status: response.status, ...result };
    }

    return result;
  }

  async get(endpoint) {
    const response = await fetch(`${BOT_API_URL}${endpoint}`);
    const result = await response.json();

    if (!response.ok) {
      throw { status: response.status, ...result };
    }

    return result;
  }
}

module.exports = new ApiClient();
