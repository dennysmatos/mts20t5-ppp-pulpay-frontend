/**
 * Suíte E2E 03: Transações, Controle de Idempotência e Máquina de Estados de Estorno (RN-FE-08 a RN-FE-10)
 * Rastreabilidade ISO-29119-3: CT-08, CT-09, CT-10, CT-11, CT-12
 */

describe('Módulo de Transações, Idempotência e Estornos (RN-FE-08, RN-FE-09, RN-FE-10)', () => {
  it('CT-08 e CT-12: deve processar cobrança PAID creditando saldo e manter botão de estorno desabilitado para transações PENDING', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/transactions'
    });

    cy.wait('@listAccounts');
    cy.wait('@listTransactions');

    // CT-12: Transação PENDING tem botão de estorno desabilitado; transação PAID tem botão habilitado
    cy.getByTestId('btn-refund-tx-paid-001').should('not.be.disabled');
    cy.getByTestId('btn-refund-tx-pending-002').should('be.disabled');

    const createdTx = {
      _id: 'tx-charge-003',
      id: 'tx-charge-003',
      merchantId: 'ed7561f8-9f64-46bb-af05-1a72947799d8',
      accountId: 'acc-principal-001',
      type: 'CHARGE',
      amount: 250.0,
      currency: 'BRL',
      status: 'PAID',
      description: 'Pedido #1050 - PIX',
      idempotencyKey: 'idem-custom-1050',
      createdAt: '2026-11-24T19:00:00.000Z',
      updatedAt: '2026-11-24T19:00:00.000Z'
    };

    cy.intercept('POST', 'http://localhost:3000/transactions', (req) => {
      expect(req.headers['idempotency-key']).to.be.a('string').and.not.be.empty;
      expect(req.body.type).to.eq('CHARGE');
      expect(req.body.amount).to.eq(250);
      expect(req.body.status).to.eq('PAID');
      req.reply({
        statusCode: 201,
        body: {
          message: 'Transação processada com sucesso',
          transaction: createdTx,
          accountBalance: 1250.0,
          idempotentReplayed: false,
          webhookDeliveries: []
        }
      });
    }).as('createTransaction');

    cy.getByTestId('select-transaction-type').select('CHARGE');
    cy.getByTestId('input-transaction-amount').clear().type('250.00');
    cy.getByTestId('select-transaction-status').select('PAID');
    cy.getByTestId('input-transaction-description').type('Pedido #1050 - PIX');
    cy.getByTestId('btn-create-transaction').click();

    cy.wait('@createTransaction');
    cy.getByTestId('alert-success-message')
      .should('be.visible')
      .and('contain.text', 'Transação processada com sucesso');
  });

  it('CT-09: deve bloquear transação de saída (PAYMENT + PAID) quando o valor excede o saldo disponível (422 INSUFFICIENT_FUNDS)', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/transactions'
    });

    cy.intercept('POST', 'http://localhost:3000/transactions', {
      statusCode: 422,
      body: {
        error: 'INSUFFICIENT_FUNDS',
        message: 'Saldo insuficiente na conta para realizar esta operação (saldo não pode ficar negativo)'
      }
    }).as('insufficientFundsTx');

    cy.getByTestId('select-transaction-type').select('PAYMENT');
    cy.getByTestId('input-transaction-amount').clear().type('5000.00');
    cy.getByTestId('select-transaction-status').select('PAID');
    cy.getByTestId('btn-create-transaction').click();

    cy.wait('@insufficientFundsTx');
    cy.getByTestId('alert-error-message')
      .should('be.visible')
      .and('contain.text', 'INSUFFICIENT_FUNDS')
      .and('contain.text', 'Saldo insuficiente na conta para realizar esta operação');
  });

  it('CT-10: deve detectar replay idempotente (200 OK idempotentReplayed: true) e exibir banner de aviso sem duplicar saldo', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/transactions'
    });

    cy.intercept('POST', 'http://localhost:3000/transactions', {
      statusCode: 200,
      body: {
        message: 'Requisição idempotente: retornando transação processada anteriormente',
        idempotentReplayed: true,
        transaction: {
          _id: 'tx-paid-001',
          id: 'tx-paid-001',
          accountId: 'acc-principal-001',
          type: 'CHARGE',
          amount: 250.0,
          currency: 'BRL',
          status: 'PAID',
          idempotencyKey: 'idem-key-2026-0001'
        },
        webhookDeliveries: []
      }
    }).as('idempotentReplayTx');

    cy.getByTestId('checkbox-keep-idempotency').check();
    cy.getByTestId('input-idempotency-key').clear().type('idem-key-2026-0001');
    cy.getByTestId('input-transaction-amount').clear().type('250.00');
    cy.getByTestId('btn-create-transaction').click();

    cy.wait('@idempotentReplayTx');
    cy.getByTestId('banner-idempotent-replay')
      .should('be.visible')
      .and('contain.text', 'Requisição idempotente: retornando transação processada anteriormente');
  });

  it('CT-11: deve realizar o estorno (REFUND) de uma transação PAID via modal de confirmação e atualizar status para REFUNDED', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/transactions'
    });

    cy.wait('@listTransactions');

    const refundedTx = {
      _id: 'tx-paid-001',
      id: 'tx-paid-001',
      merchantId: 'ed7561f8-9f64-46bb-af05-1a72947799d8',
      accountId: 'acc-principal-001',
      type: 'CHARGE',
      amount: 250.0,
      currency: 'BRL',
      status: 'REFUNDED',
      description: 'Pedido #9841 - Assinatura Anual',
      idempotencyKey: 'idem-key-2026-0001',
      refundReason: 'Cancelamento solicitado pelo cliente dentro do prazo de 7 dias',
      refundedAt: '2026-11-24T19:15:00.000Z',
      createdAt: '2026-11-12T18:05:00.000Z',
      updatedAt: '2026-11-24T19:15:00.000Z'
    };

    cy.intercept('POST', 'http://localhost:3000/transactions/tx-paid-001/refund', (req) => {
      expect(req.body.reason).to.eq('Cancelamento solicitado pelo cliente dentro do prazo de 7 dias');
      req.reply({
        statusCode: 200,
        body: {
          message: 'Estorno de transação realizado com sucesso',
          transaction: refundedTx,
          accountBalance: 750.0,
          webhookDeliveries: []
        }
      });
    }).as('refundTransaction');

    cy.intercept('GET', 'http://localhost:3000/transactions*', {
      statusCode: 200,
      body: {
        total: 1,
        transactions: [refundedTx]
      }
    }).as('reloadAfterRefund');

    cy.getByTestId('btn-refund-tx-paid-001').click();
    cy.getByTestId('modal-refund').should('have.class', 'is-active');
    cy.getByTestId('refund-impact-box').should('contain.text', 'DEBITARÁ');

    cy.getByTestId('input-refund-reason').type(
      'Cancelamento solicitado pelo cliente dentro do prazo de 7 dias'
    );
    cy.getByTestId('btn-confirm-refund').click();

    cy.wait('@refundTransaction');
    cy.wait('@reloadAfterRefund');

    cy.getByTestId('alert-success-message')
      .should('be.visible')
      .and('contain.text', 'Estorno de transação realizado com sucesso');
    cy.getByTestId('badge-status-tx-paid-001').should('contain.text', 'REFUNDED');
    cy.getByTestId('btn-refund-tx-paid-001').should('be.disabled');
  });
});
