import './commands.js';

beforeEach(() => {
  cy.intercept('GET', '/config.js', {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8'
    },
    body: 'window.__PULSAR_CONFIG__ = {"VITE_API_BASE_URL":"http://localhost:3000","API_BASE_URL":"http://localhost:3000"};'
  });
});

