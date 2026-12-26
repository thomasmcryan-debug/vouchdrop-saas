import { createApp } from './app.js';
import { runGlobalExpirySweep } from './services/expirySweep.js';
import { runGlobalLifecycleSweep } from './services/lifecycleEngine.js';

const { app, config, store, emailService } = createApp();
const SWEEP_INTERVAL_MS = 6 * 60 * 60 * 1000;

async function start() {
  const info = await store.init();
  let sweepTimer = null;

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`[sharedterm] Server listening on 0.0.0.0:${config.port} (store: ${info.mode}, env: ${config.nodeEnv})`);
  });

  if (config.enableExpirySweepInterval) {
    sweepTimer = setInterval(() => {
      runGlobalExpirySweep({ config, store, emailService, withinDays: 14, sendReminders: true })
        .then((res) => {
          if (res.totalExpired > 0 || res.totalRemindersSent > 0) {
            console.log(
              `[sharedterm] Expiry sweep: expired=${res.totalExpired}, remindersSent=${res.totalRemindersSent} across ${res.workspacesScanned} workspace(s)`
            );
          }
        })
        .catch((err) => console.error('[sharedterm] Expiry sweep error:', err.message));

      runGlobalLifecycleSweep({ config, store, emailService })
        .then((res) => {
          if (res.totalTriggered > 0) {
            console.log(
              `[sharedterm] Lifecycle sweep: triggered=${res.totalTriggered} across ${res.workspacesScanned} workspace(s)`
            );
          }
        })
        .catch((err) => console.error('[sharedterm] Lifecycle sweep error:', err.message));
    }, SWEEP_INTERVAL_MS);
    if (typeof sweepTimer.unref === 'function') sweepTimer.unref();
  }

  const shutdown = (signal) => {
    console.log(`[sharedterm] Received ${signal}; shutting down...`);
    if (sweepTimer) clearInterval(sweepTimer);
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[sharedterm] Fatal boot error:', err);
  process.exit(1);
});
