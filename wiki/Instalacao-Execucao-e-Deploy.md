# Instalação, Execução Local, Testes e Deploy

Este guia apresenta o passo a passo para executar o ecossistema **PulPay (`pulsar payments`)** localmente, rodar a suíte de testes automatizados com cobertura de código e sincronizar a documentação com a aba **Wiki** do GitHub.

---

## 1. Executando o Ecossistema Completo Localmente e em Produção (Aiven PostgreSQL)

### Passo 1 — Iniciar a API Backend (`ppp-pulpay-backend` na porta `3000` conectada ao PostgreSQL Aiven.io)
Em um terminal, acesse o diretório do backend (certifique-se de que as variáveis de conexão do **PostgreSQL da Aiven Cloud** como `DATABASE_URL` / `PG_HOST`, `PG_USER`, `PG_PASSWORD` e `PG_CA_CERT` estejam configuradas no `.env` do backend):
```bash
cd ../ppp-pulpay-backend
npm install
npm start
```
- A API estará disponível localmente em `http://localhost:3000` (e em produção na Vercel em `https://pulpay-backend.vercel.app`)
- Documentação interativa Swagger UI: `http://localhost:3000/api-docs` (Produção: `https://pulpay-backend.vercel.app/api-docs/#/`)
- Healthcheck do Backend e status do PostgreSQL: `http://localhost:3000/health` (Produção: `https://pulpay-backend.vercel.app/health`)

### Passo 2 — Iniciar a Aplicação Web Frontend (`ppp-pulpay-frontend` na porta `4000`)
Em outro terminal, acesse o diretório do frontend:
```bash
cd ../ppp-pulpay-frontend
npm install
npm start
```
- A Aplicação Web estará disponível localmente em `http://localhost:4000` (e em produção na Vercel em `https://pulpay.qatec.com.br`)
- Healthcheck do Frontend: `http://localhost:4000/health`
- Configuração dinâmica injetada: `http://localhost:4000/config.js`

---

## 2. Variáveis de Ambiente (`.env`) e Isolamento de Credenciais

O arquivo `.env` na raiz do `ppp-pulpay-frontend` (criado a partir do `.env.example`) suporta:

```env
PORT=4000

# Ambiente Local (Desenvolvimento)
VITE_API_BASE_URL=http://localhost:3000
API_BASE_URL=http://localhost:3000

# Ambiente de Produção (Vercel -> Backend conectado ao PostgreSQL na Aiven Cloud)
# VITE_API_BASE_URL=https://pulpay-backend.vercel.app
# API_BASE_URL=https://pulpay-backend.vercel.app
```

> **Segurança e Dados Sensíveis:** Na **Vercel**, o projeto Frontend (`pulpay`) utiliza apenas `VITE_API_BASE_URL=https://pulpay-backend.vercel.app` e `API_BASE_URL=https://pulpay-backend.vercel.app`. As credenciais sensíveis do banco de dados **PostgreSQL da Aiven.io** (`DATABASE_URL`, `PG_PASSWORD`, `PG_CA_CERT`) permanecem isoladas e criptografadas exclusivamente nas variáveis de ambiente do projeto Backend (`pulpay-backend`).

---

## 3. Executando os Testes Automatizados (Unitários, Cobertura e E2E Cypress)

O projeto conta com duas camadas complementares de testes automatizados:

### 3.1 Testes Unitários e de Integração (`node:test`)
```bash
# Executa as 3 suítes e 14 testes automatizados de servidor, cliente HTTP e formatadores
npm test

# Executa os testes gerando o relatório detalhado de cobertura (> 96%)
npm run test:coverage
```

O que é validado automaticamente pela suíte `tests/frontend.test.js`:
1. Formatação monetária `BRL` (`R$ 1.250,50`), serialização decimal com 2 casas e formatação de datas `dd/MM/yyyy HH:mm:ss` (`RN-FE-02`).
2. Máscara dinâmica de CPF/CNPJ (`RN-FE-04`), validação de e-mail, validação de URL de Webhook (`RN-FE-11`), geração de `Idempotency-Key` (`RN-FE-08`) e sanitização `escapeHtml` contra XSS.
3. Ciclo de vida da sessão JWT, injeção automática do header `Authorization: Bearer <token>` e interceptação global de `401 Unauthorized` (`RN-FE-01`).
4. Consumo determinístico da propriedade `message` nos erros `400`, `409`, `422`, `500` e falhas de rede (`RN-FE-03`).
5. Respostas dos endpoints Express (`/health`, `/config.js`, `/api/config`, `/vendor/bulma/bulma.min.css`, `/favicon.svg`), presença de todos os seletores `data-testid`, seção estática *"Quem Somos"* e player de vídeo em loop.

### 3.2 Testes End-to-End (E2E) Web com Cypress (`v16.4.0` — Nativo Apple Silicon `arm64`)
O projeto utiliza o **Cypress `^16.4.0`** com binário nativo `Mach-O 64-bit arm64` para processadores **Apple Silicon (M1/M2/M3/M4)** — sem necessidade de Rosetta 2 — e compatibilidade multiplataforma (Linux/Windows/macOS). As 4 suítes E2E localizadas em `cypress/e2e/` automatizam os 14 Casos de Teste da especificação **[Casos de Teste (ISO/IEC/IEEE 29119-3)](Casos-de-Teste-ISO-29119-3)**:
- `cypress/e2e/01-auth.cy.js`: Route Guards (`CT-04`), Cadastro de Lojista com máscara CNPJ (`CT-01`), Valor Limite de senha fraca (`CT-02`), Login inválido (`CT-03`) e interceptação de sessão expirada `401` (`RN-FE-01`).
- `cypress/e2e/02-accounts.cy.js`: Empty State (`RN-FE-06`), Criação de Carteira BRL (`CT-05`), Trava de saldo negativo (`CT-06`) e Moeda não suportada (`CT-07`).
- `cypress/e2e/03-transactions.cy.js`: Cobrança `PAID` e máquina de estados `PENDING` (`CT-08`, `CT-12`), Saldo insuficiente em saídas (`CT-09`), Replay Idempotente `200 OK` (`CT-10`) e Estorno (`REFUND`) com modal de confirmação (`CT-11`).
- `cypress/e2e/04-webhooks-and-ui.cy.js`: Validação de URL de Webhook (`CT-13`), Simulador HMAC SHA-256 (`CT-14`), alternância Dark/Light Theme e seção estática *"Quem Somos"*.

```bash
# Inicia automaticamente o servidor Express na porta 4000 e executa todas as suítes Cypress em modo headless
npm run test:e2e

# Ou, caso o servidor já esteja rodando na porta 4000:
npm run cy:run
npm run cy:open
```

---

## 4. Como Publicar estes Arquivos na Aba "Wiki" do GitHub

O GitHub armazena a aba **Wiki** de cada repositório em um repositório Git dedicado (`mts20t5-ppp-pulpay-frontend.wiki.git`), que é inicializado assim que a primeira página é criada na interface web do GitHub:

1. Acesse o repositório no GitHub (`https://github.com/dennysmatos/mts20t5-ppp-pulpay-frontend/wiki`).
2. Clique em **"Create the first page"** e salve a página inicial para o GitHub inicializar o repositório `.wiki.git`.
3. No terminal, clone o repositório da Wiki, copie os arquivos da pasta `wiki/` deste projeto e faça o push:
   ```bash
   git clone https://github.com/dennysmatos/mts20t5-ppp-pulpay-frontend.wiki.git /tmp/pulpay-wiki
   cp wiki/*.md /tmp/pulpay-wiki/
   cd /tmp/pulpay-wiki
   git add .
   git commit -m "docs(wiki): publica documentacao completa da Wiki do PulPay"
   git push origin master
   ```
4. Os arquivos `_Sidebar.md` e `_Footer.md` incluídos na pasta `wiki/` serão reconhecidos automaticamente pelo GitHub para montar o menu lateral e o rodapé de todas as páginas da Wiki.
