const { GoogleGenerativeAI } = require('@google/generative-ai');

const apiKey = 'AIzaSyDxAv4dKMSqReiegPn0Z7ljkRP3rmy7H8c';

const genAI = new GoogleGenerativeAI(apiKey);

async function listModels() {
  try {
    const models = await genAI.listModels();
    
    console.log('Доступные модели:\n');
    
    for (const model of models) {
      console.log(`- ${model.name}`);
      console.log(`  Поддерживаемые методы: ${model.supportedGenerationMethods.join(', ')}`);
      console.log('');
    }
  } catch (error) {
    console.error('Ошибка:', error.message);
  }
}

listModels();
