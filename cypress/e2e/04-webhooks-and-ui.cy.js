/**
 * Suíte E2E 04: Webhooks, Simulador HMAC SHA-256, Dark/Light Theme e Seção Quem Somos (RN-FE-11, RN-FE-12)
 * Rastreabilidade ISO-29119-3: CT-13, CT-14
 */

describe('Módulo de Webhooks, Simulador HMAC, Tema e Quem Somos (RN-FE-11, RN-FE-12)', () => {
  it('CT-13: deve bloquear o cadastro de webhook com URL sem protocolo http:// ou https:// (400 INVALID_WEBHOOK_URL)', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/webhooks'
    });

    cy.wait('@listWebhooks');

    cy.getByTestId('input-webhook-url').type('ftp://servidor.loja.com.br/webhook');
    cy.getByTestId('btn-save-webhook').click();

    cy.getByTestId('alert-error-message')
      .should('be.visible')
      .and('contain.text', 'INVALID_WEBHOOK_URL')
      .and('contain.text', 'Informe uma URL válida (http:// ou https://) para o cadastro do webhook');
  });

  it('CT-14: deve simular disparo de webhook e exibir assinatura criptográfica HMAC SHA-256 (sha256=<64_hex>)', () => {
    const simulatedSignature =
      'sha256=9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';

    cy.mockAuthenticatedSession({
      initialPath: '/webhooks'
    });

    cy.intercept('POST', 'http://localhost:3000/webhooks/test', {
      statusCode: 200,
      body: {
        message: 'Disparo de webhook simulado com assinatura HMAC SHA-256 gerada',
        webhookId: 'wh-pulsar-001',
        targetUrl: 'https://api.lojaestrela.com.br/webhooks/pulsar',
        event: 'webhook.test',
        headers: {
          'Content-Type': 'application/json',
          'X-Signature': simulatedSignature,
          'X-Pulsar-Event': 'webhook.test'
        },
        payload: {
          id: 'evt_test_001',
          event: 'webhook.test',
          createdAt: '2026-11-24T19:30:00.000Z',
          data: {
            orderId: '9841',
            status: 'PAID',
            amount: 250
          }
        },
        deliveryLog: {
          _id: 'log-001',
          event: 'webhook.test',
          signature: simulatedSignature,
          status: 'SIMULATED',
          statusCode: 200,
          attemptedAt: '2026-11-24T19:30:00.000Z'
        }
      }
    }).as('simulateWebhook');

    cy.getByTestId('btn-simulate-webhook').click();

    cy.wait('@simulateWebhook');
    cy.getByTestId('simulation-result-panel').should('be.visible');
    cy.getByTestId('sim-target-url').should(
      'have.value',
      'https://api.lojaestrela.com.br/webhooks/pulsar'
    );
    cy.getByTestId('code-hmac-signature')
      .should('be.visible')
      .invoke('text')
      .then((text) => {
        expect(text.trim()).to.match(/^sha256=[a-f0-9]{64}$/);
      });
  });

  it('deve alternar entre Dark Theme e Light Theme e validar a seção estática Quem Somos com controles de vídeo', () => {
    cy.mockAuthenticatedSession({
      initialPath: '/dashboard'
    });

    // Tema padrão é dark (Azul Noturno do Brandbook PulPay)
    cy.get('html').should('have.attr', 'data-theme', 'dark');

    // Alterna para Light Theme
    cy.getByTestId('btn-theme-toggle').click();
    cy.get('html').should('have.attr', 'data-theme', 'light');

    // Alterna de volta para Dark Theme
    cy.getByTestId('btn-theme-toggle').click();
    cy.get('html').should('have.attr', 'data-theme', 'dark');

    // Valida seção estática Quem Somos e metadados da Mentoria 2.0
    cy.getByTestId('section-about').should('be.visible');
    cy.getByTestId('about-portfolio-badge').should(
      'contain.text',
      'Projeto de Portfólio Pessoal - Turma 5'
    );
    cy.getByTestId('about-author-badge').should('contain.text', 'By Dennys Matos');

    // Valida player de vídeo em loop e botões de controle (pausar/mutar)
    cy.getByTestId('about-video-player')
      .should('have.attr', 'loop')
      .and('exist');
    cy.getByTestId('btn-video-play-toggle').should('be.visible');
    cy.getByTestId('btn-video-mute-toggle').should('be.visible');
  });
});
