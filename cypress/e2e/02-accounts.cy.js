/**
 * Suíte E2E 02: Gestão de Contas / Carteiras BRL (RN-FE-02, RN-FE-06, RN-FE-07)
 * Rastreabilidade ISO-29119-3: CT-05, CT-06, CT-07
 */

describe('Módulo de Contas e Carteiras BRL (RN-FE-06, RN-FE-07)', () => {
  it('RN-FE-06: deve exibir Empty State quando o lojista não possuir carteiras cadastradas (total: 0)', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/accounts',
      accounts: []
    });

    cy.wait('@listAccounts');
    cy.getByTestId('accounts-empty-state')
      .should('be.visible')
      .and('contain.text', 'Nenhuma carteira encontrada (total: 0)');
  });

  it('CT-05: deve criar uma nova carteira operacional em BRL com saldo inicial positivo e formatar em pt-BR', () => {
    const newAccount = {
      _id: 'acc-pix-002',
      id: 'acc-pix-002',
      merchantId: 'ed7561f8-9f64-46bb-af05-1a72947799d8',
      name: 'Carteira Recebiveis PIX',
      currency: 'BRL',
      balance: 1500.5,
      status: 'ACTIVE',
      createdAt: '2026-11-24T18:00:00.000Z',
      updatedAt: '2026-11-24T18:00:00.000Z'
    };

    cy.mockAuthenticatedSession({
      initialPath: '/accounts',
      accounts: []
    });

    cy.intercept('POST', 'http://localhost:3000/accounts', (req) => {
      expect(req.body.name).to.eq('Carteira Recebiveis PIX');
      expect(req.body.currency).to.eq('BRL');
      expect(req.body.initialBalance).to.eq(1500.5);
      req.reply({
        statusCode: 201,
        body: {
          message: 'Conta criada com sucesso',
          account: newAccount
        }
      });
    }).as('createAccount');

    cy.intercept('GET', 'http://localhost:3000/accounts', {
      statusCode: 200,
      body: {
        total: 1,
        accounts: [newAccount]
      }
    }).as('reloadAccounts');

    cy.getByTestId('input-account-name').type('Carteira Recebiveis PIX');
    cy.getByTestId('select-currency').select('BRL');
    cy.getByTestId('input-initial-balance').clear().type('1500.50');
    cy.getByTestId('btn-new-account').click();

    cy.wait('@createAccount');
    cy.wait('@reloadAccounts');

    cy.getByTestId('alert-success-message')
      .should('be.visible')
      .and('contain.text', 'Conta criada com sucesso');

    cy.getByTestId('account-card-acc-pix-002').should('be.visible');
    cy.getByTestId('account-status-acc-pix-002').should('contain.text', 'ACTIVE');
    cy.getByTestId('account-balance-value').should('contain.text', '1.500,50');
  });

  it('CT-06: deve bloquear a criação de carteira com saldo inicial negativo (422 NEGATIVE_BALANCE_NOT_ALLOWED)', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/accounts'
    });

    cy.intercept('POST', 'http://localhost:3000/accounts', {
      statusCode: 422,
      body: {
        error: 'NEGATIVE_BALANCE_NOT_ALLOWED',
        message: 'Operação não permitida: o saldo da conta não pode ser negativo'
      }
    }).as('createNegativeAccount');

    cy.getByTestId('input-account-name').type('Carteira Invalida');
    cy.getByTestId('input-initial-balance').clear().type('-50.00');
    cy.getByTestId('btn-new-account').click();

    cy.wait('@createNegativeAccount');
    cy.getByTestId('alert-error-message')
      .should('be.visible')
      .and('contain.text', 'NEGATIVE_BALANCE_NOT_ALLOWED')
      .and('contain.text', 'Operação não permitida: o saldo da conta não pode ser negativo');
  });

  it('CT-07: deve bloquear a criação de carteira com moeda diferente de BRL (422 UNSUPPORTED_CURRENCY)', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/accounts'
    });

    cy.intercept('POST', 'http://localhost:3000/accounts', {
      statusCode: 422,
      body: {
        error: 'UNSUPPORTED_CURRENCY',
        message: 'Moeda não suportada. O Pulsar Payments opera exclusivamente com BRL'
      }
    }).as('createUsdAccount');

    cy.getByTestId('select-currency').select('USD');
    cy.getByTestId('input-initial-balance').clear().type('100.00');
    cy.getByTestId('btn-new-account').click();

    cy.wait('@createUsdAccount');
    cy.getByTestId('alert-error-message')
      .should('be.visible')
      .and('contain.text', 'UNSUPPORTED_CURRENCY')
      .and('contain.text', 'Moeda não suportada. O Pulsar Payments opera exclusivamente com BRL');
  });
});
