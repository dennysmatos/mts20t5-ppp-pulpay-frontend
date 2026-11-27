/**
 * Suíte E2E 01: Autenticação, Validações Client-Side e Proteção de Rotas (RN-FE-01, RN-FE-04, RN-FE-05)
 * Rastreabilidade ISO-29119-3: CT-01, CT-02, CT-03, CT-04
 */

describe('Módulo de Autenticação e Route Guards (RN-FE-01, RN-FE-04, RN-FE-05)', () => {
  beforeEach(() => {
    cy.clearLocalStorage();
  });

  it('CT-04: deve redirecionar usuários não autenticados para /login ao tentar acessar rotas privadas', () => {
    cy.visit('/dashboard');
    cy.location('pathname').should('eq', '/login');

    cy.visit('/accounts');
    cy.location('pathname').should('eq', '/login');

    cy.visit('/transactions');
    cy.location('pathname').should('eq', '/login');

    cy.visit('/webhooks');
    cy.location('pathname').should('eq', '/login');
  });

  it('CT-01: deve registrar um novo lojista com sucesso, aplicar máscara de CNPJ e redirecionar para /dashboard', () => {
    cy.fixture('pulpayData.json').then((data) => {
      cy.intercept('POST', 'http://localhost:3000/auth/register', (req) => {
        expect(req.body.name).to.eq('Pulsar Comercio Digital LTDA');
        expect(req.body.email).to.eq('contato@pulsardigital.com.br');
        expect(req.body.document).to.eq('12.345.678/0001-99');
        req.reply({
          statusCode: 201,
          body: {
            message: 'Lojista registrado com sucesso',
            token: data.token,
            expiresIn: '1d',
            merchant: {
              ...data.merchant,
              name: 'Pulsar Comercio Digital LTDA',
              email: 'contato@pulsardigital.com.br'
            }
          }
        });
      }).as('registerMerchant');

      cy.intercept('GET', 'http://localhost:3000/accounts', { statusCode: 200, body: { total: 0, accounts: [] } });
      cy.intercept('GET', 'http://localhost:3000/transactions*', { statusCode: 200, body: { total: 0, transactions: [] } });
      cy.intercept('GET', 'http://localhost:3000/webhooks', { statusCode: 200, body: { total: 0, webhooks: [] } });

      cy.visit('/login');
      cy.getByTestId('tab-auth-register').click();
      cy.location('pathname').should('eq', '/register');

      cy.getByTestId('input-name').type('  Pulsar Comercio Digital LTDA  ');
      cy.getByTestId('input-email').type('CONTATO@PULSARDIGITAL.COM.BR').blur();
      cy.getByTestId('input-email').should('have.value', 'contato@pulsardigital.com.br');

      cy.getByTestId('input-document').type('12345678000199');
      cy.getByTestId('input-document').should('have.value', '12.345.678/0001-99');

      cy.getByTestId('input-password').type('Senha@123');
      cy.getByTestId('btn-submit-auth').click();

      cy.wait('@registerMerchant');
      cy.location('pathname').should('eq', '/dashboard');
      cy.getByTestId('alert-success-message')
        .should('be.visible')
        .and('contain.text', 'Lojista registrado com sucesso');
      cy.getByTestId('merchant-header-info')
        .should('be.visible')
        .and('contain.text', 'Pulsar Comercio Digital LTDA');
    });
  });

  it('CT-02: deve bloquear o cadastro ao informar senha com menos de 6 caracteres (Valor Limite = 5 caracteres)', () => {
    cy.visit('/register');

    cy.getByTestId('input-name').type('Loja Teste QA');
    cy.getByTestId('input-email').type('qa.limite@pulsar.com.br');
    cy.getByTestId('input-password').type('12345');

    cy.get('#help-password')
      .should('be.visible')
      .and('contain.text', 'A senha deve possuir no mínimo 6 caracteres');

    cy.getByTestId('btn-submit-auth').click();

    cy.getByTestId('alert-error-message')
      .should('be.visible')
      .and('contain.text', 'WEAK_PASSWORD')
      .and('contain.text', 'A senha deve possuir no mínimo 6 caracteres');
    cy.location('pathname').should('eq', '/register');
  });

  it('CT-03: deve exibir alerta de credenciais inválidas (401) preservando o e-mail e limpando apenas a senha', () => {
    cy.intercept('POST', 'http://localhost:3000/auth/login', {
      statusCode: 401,
      body: {
        error: 'INVALID_CREDENTIALS',
        message: 'Credenciais inválidas: e-mail ou senha incorretos'
      }
    }).as('loginInvalid');

    cy.visit('/login');
    cy.getByTestId('input-email').type('financeiro@lojaestrela.com.br');
    cy.getByTestId('input-password').type('SenhaErrada999');
    cy.getByTestId('btn-submit-auth').click();

    cy.wait('@loginInvalid');
    cy.getByTestId('alert-error-message')
      .should('be.visible')
      .and('contain.text', 'Credenciais inválidas: e-mail ou senha incorretos');

    cy.getByTestId('input-email').should('have.value', 'financeiro@lojaestrela.com.br');
    cy.getByTestId('input-password').should('have.value', '');
  });

  it('RN-FE-01: deve interceptar 401 Unauthorized em rota privada, limpar sessão e redirecionar para /login', () => {
    cy.fixture('pulpayData.json').then((data) => {
      cy.intercept('GET', 'http://localhost:3000/accounts', {
        statusCode: 401,
        body: {
          error: 'UNAUTHORIZED',
          message: 'Token JWT inválido ou expirado'
        }
      }).as('expiredSession');

      cy.visit('/accounts', {
        onBeforeLoad(win) {
          win.localStorage.setItem('pulsar_jwt_token', 'expired-jwt');
          win.localStorage.setItem('pulsar_merchant', JSON.stringify(data.merchant));
        }
      });

      cy.wait('@expiredSession');
      cy.location('pathname').should('eq', '/login');
      cy.getByTestId('alert-error-message')
        .should('be.visible')
        .and('contain.text', 'Sua sessão expirou ou é inválida. Faça login novamente.');
    });
  });
});
