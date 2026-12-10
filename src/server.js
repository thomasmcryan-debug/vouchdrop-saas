import { createApp } from './app.js';

const { app, config, store } = createApp();

async function start() {
  const info = await store.init();
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`[vouchdrop] Server listening on 0.0.0.0:${config.port} (store: ${info.mode}, env: ${config.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`[vouchdrop] Received ${signal}; shutting down...`);
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[vouchdrop] Fatal boot error:', err);
  process.exit(1);
});
