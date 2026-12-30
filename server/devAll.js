const apiProc = Bun.spawn(['bun', 'run', 'server/index.js'], {
  stdout: 'inherit',
  stderr: 'inherit',
});

const viteProc = Bun.spawn(['bun', 'run', 'dev'], {
  stdout: 'inherit',
  stderr: 'inherit',
});

const shutdown = () => {
  apiProc.kill();
  viteProc.kill();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await Promise.all([apiProc.exited, viteProc.exited]);
