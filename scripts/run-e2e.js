import { spawn } from 'node:child_process';
import app from '../src/app.js';

const PORT = Number(process.env.PORT) || 4000;

function runCypress(serverToClose = null) {
  const cleanEnv = {
    ...process.env,
    CYPRESS_BASE_URL: `http://localhost:${PORT}`
  };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;

  const cypressProcess = spawn('npx', ['cypress', 'run'], {
    stdio: 'inherit',
    shell: true,
    env: cleanEnv
  });

  cypressProcess.on('close', (code) => {
    if (serverToClose) {
      serverToClose.close(() => {
        process.exit(code ?? 0);
      });
    } else {
      process.exit(code ?? 0);
    }
  });
}

const server = app.listen(PORT, () => {
  console.log(`[E2E Runner] Servidor Web PulPay iniciado em http://localhost:${PORT}`);
  runCypress(server);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(
      `[E2E Runner] Porta ${PORT} já está em uso. Executando Cypress contra a instância ativa em http://localhost:${PORT}`
    );
    runCypress(null);
  } else {
    console.error('[E2E Runner] Erro ao iniciar servidor:', err);
    process.exit(1);
  }
});
