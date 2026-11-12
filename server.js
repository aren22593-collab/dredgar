require("@next/env").loadEnvConfig(__dirname);
/**
 * Startup file for hosting panels that run a Node.js file directly
 * (cPanel "Setup Node.js App" / Passenger). Serves the built app
 * (`npm run build` first) on PORT. On a VPS use `npm start` instead.
 */
const { createServer } = require("node:http");
const next = require("next");

const port = Number(process.env.PORT) || 3000;
const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((request, response) => handle(request, response)).listen(port, () => {
    console.log(`Dr. Edgar booking is running on port ${port}`);
  });
});
