const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const PORT = Number(process.env.PORT) || 3050;

/**
 * PM2 Production Configuration for Smart Workspace Management System (SWMS)
 *
 * Safe for shared VPS servers running multiple projects:
 * - Uses configurable PORT from .env (default 3050, avoiding common port 3000).
 * - Binds to 127.0.0.1 behind Nginx reverse proxy.
 * - Keeps `instances: 1` and `exec_mode: "fork"` so in-memory SSE events
 *   (`src/lib/realtime.ts`) stay consistent across Admin and Customer portals.
 */
module.exports = {
  apps: [
    {
      name: "swms",
      script: "./node_modules/next/dist/bin/next",
      args: `start -p ${PORT} -H 127.0.0.1`,
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      env: {
        NODE_ENV: "production",
        PORT,
      },
      error_file: "./logs/pm2-error.log",
      out_file: "./logs/pm2-out.log",
      merge_logs: true,
      time: true,
    },
  ],
};
