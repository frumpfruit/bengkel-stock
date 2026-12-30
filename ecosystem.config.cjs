module.exports = {
  apps: [
    {
      name: 'pskl-rasyid',
      script: 'bun',
      args: 'run dev:all',
      cwd: __dirname,
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: 'production',
        API_PORT: 3001,
      },
    },
  ],
};
