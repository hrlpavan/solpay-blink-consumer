import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPaymentQuote, getConsumerWallet } from "./core/consumer.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "../public");
const PORT = Number(process.env.PORT || 4176);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname === "/api/quote") {
      const data = await getPaymentQuote(
        {
          token: url.searchParams.get("token") || "SOL",
          usdAmount: Number(url.searchParams.get("usd") || 25),
          recipient: url.searchParams.get("to") || "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
          label: url.searchParams.get("label") || "SolPayBlink Checkout",
          message: url.searchParams.get("msg") || "Instant Solana Pay via CoinGecko live rate",
        },
        process.env
      );
      return sendJson(res, 200, data);
    }

    if (url.pathname === "/api/wallet") {
      const data = await getConsumerWallet(url.searchParams.get("address") || "", process.env);
      return sendJson(res, 200, data);
    }

    const relPath = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
    const filePath = path.join(PUBLIC_DIR, relPath);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not Found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`SolPayBlink Consumer App running at http://127.0.0.1:${PORT}`);
});
