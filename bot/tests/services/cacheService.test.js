import { describe, it, expect, vi, beforeEach } from 'vitest';
import CacheService from '../../services/cacheService.js';

describe('CacheService', () => {
  let redisClient;
  let cacheService;

  beforeEach(() => {
    redisClient = {
      get: vi.fn(),
      setEx: vi.fn(),
      del: vi.fn(),
      keys: vi.fn(),
    };
    cacheService = new CacheService(redisClient);
  });

  describe('generateKey', () => {
    it('должен генерировать ключ из префикса, chatId и периода', () => {
      const key = cacheService.generateKey('stats', 12345, 'week');
      expect(key).toBe('stats:12345:week');
    });

    it('должен обрабатывать разные типы данных', () => {
      const key1 = cacheService.generateKey('toxic', -100500, 'today');
      const key2 = cacheService.generateKey('analyze', 999, 'all');
      
      expect(key1).toBe('toxic:-100500:today');
      expect(key2).toBe('analyze:999:all');
    });
  });

  describe('get', () => {
    it('должен вернуть распарсенные данные из кэша', async () => {
      const mockData = { users: [], total: 0 };
      redisClient.get.mockResolvedValue(JSON.stringify(mockData));

      const result = await cacheService.get('test:key');

      expect(redisClient.get).toHaveBeenCalledWith('test:key');
      expect(result).toEqual(mockData);
    });

    it('должен вернуть null если данных нет', async () => {
      redisClient.get.mockResolvedValue(null);

      const result = await cacheService.get('test:key');

      expect(result).toBeNull();
    });

    it('должен обработать ошибку парсинга JSON', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      redisClient.get.mockResolvedValue('invalid json');

      const result = await cacheService.get('test:key');

      expect(result).toBeNull();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('set', () => {
    it('должен сохранить данные в кэш с TTL', async () => {
      const data = { test: 'data' };
      
      await cacheService.set('test:key', data);

      expect(redisClient.setEx).toHaveBeenCalledWith(
        'test:key',
        1200,
        JSON.stringify(data)
      );
    });

    it('должен обработать ошибку при сохранении', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      redisClient.setEx.mockRejectedValue(new Error('Redis error'));

      await expect(cacheService.set('key', {})).resolves.not.toThrow();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('delete', () => {
    it('должен удалить ключ из кэша', async () => {
      await cacheService.delete('test:key');

      expect(redisClient.del).toHaveBeenCalledWith('test:key');
    });
  });

  describe('clear', () => {
    it('должен удалить ключи по паттерну', async () => {
      redisClient.keys.mockResolvedValue(['key1', 'key2']);
      
      await cacheService.clear('test:*');

      expect(redisClient.keys).toHaveBeenCalledWith('test:*');
      expect(redisClient.del).toHaveBeenCalledWith(['key1', 'key2']);
    });

    it('не должен вызывать del если ключей нет', async () => {
      redisClient.keys.mockResolvedValue([]);
      
      await cacheService.clear('test:*');

      expect(redisClient.keys).toHaveBeenCalledWith('test:*');
      expect(redisClient.del).not.toHaveBeenCalled();
    });
  });
});
