// ============================================================================
// Comandos Customizados Cypress (Padrão QA 2.0 / Boas Práticas de Mercado)
// ============================================================================

/**
 * Seleciona um elemento pelo atributo resiliente data-testid
 */
Cypress.Commands.add('getByTestId', (testId, options = {}) => {
  return cy.get(`[data-testid="${testId}"]`, options);
});

/**
 * Inicializa uma sessão autenticada no localStorage e intercepta os endpoints base
 * do Dashboard (/accounts, /transactions, /webhooks) para testes determinísticos.
 */
Cypress.Commands.add('mockAuthenticatedSession', (overrides = {}) => {
  cy.fixture('pulpayData.json').then((fixtureData) => {
    const merchant = overrides.merchant || fixtureData.merchant;
    const token = overrides.token || fixtureData.token;
    const accounts = overrides.accounts ?? fixtureData.accounts;
    const transactions = overrides.transactions ?? fixtureData.transactions;
    const webhooks = overrides.webhooks ?? fixtureData.webhooks;

    cy.intercept('GET', 'http://localhost:3000/accounts', {
      statusCode: 200,
      body: {
        total: accounts.length,
        accounts
      }
    }).as('listAccounts');

    cy.intercept('GET', 'http://localhost:3000/transactions*', {
      statusCode: 200,
      body: {
        total: transactions.length,
        transactions
      }
    }).as('listTransactions');

    cy.intercept('GET', 'http://localhost:3000/webhooks', {
      statusCode: 200,
      body: {
        total: webhooks.length,
        webhooks
      }
    }).as('listWebhooks');

    cy.visit(overrides.initialPath || '/dashboard', {
      onBeforeLoad(win) {
        win.localStorage.setItem('pulsar_jwt_token', token);
        win.localStorage.setItem('pulsar_merchant', JSON.stringify(merchant));
      }
    });
  });
});
