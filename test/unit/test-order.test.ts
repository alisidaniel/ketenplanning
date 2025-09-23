describe('Test Execution Order', () => {
    beforeAll(() => {
      console.log('Unit tests starting...');
    });
  
    test('Lambda handlers should be defined', () => {
      const { handler: excelParser } = require('../../lambda/excel-parser');
      const { handler: eventProcessor } = require('../../lambda/event-processor');
      
      expect(excelParser).toBeDefined();
      expect(eventProcessor).toBeDefined();
    });
  
    test('Configuration should be valid', () => {
      const { config, validateConfig } = require('../../lib/config');
      
      expect(() => validateConfig()).not.toThrow();
      expect(config.app.env).toBeDefined();
    });
  
    afterAll(() => {
      console.log('Unit tests completed.');
    });
  });