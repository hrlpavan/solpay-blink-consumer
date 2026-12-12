const COINGECKO_PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const COINGECKO_PUB_BASE = "https://api.coingecko.com/api/v3";
const GECKO_TERMINAL_BASE = "https://api.geckoterminal.com/api/v2";
const SOLANA_RPC_DEFAULT = "https://api.mainnet-beta.solana.com";
const LAMPORTS_PER_SOL = 1_000_000_000;

export const POPULAR_SOLANA_TOKENS = {
  SOL: { symbol: "SOL", name: "Solana", coingeckoId: "solana", mint: null, decimals: 9 },
  USDC: {
    symbol: "USDC",
    name: "USD Coin",
    coingeckoId: "usd-coin",
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    decimals: 6,
  },
  JUP: {
    symbol: "JUP",
    name: "Jupiter",
    coingeckoId: "jupiter-exchange-solana",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    decimals: 6,
  },
  BONK: {
    symbol: "BONK",
    name: "Bonk",
    coingeckoId: "bonk",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    decimals: 5,
  },
  RAY: {
    symbol: "RAY",
    name: "Raydium",
    coingeckoId: "raydium",
    mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
    decimals: 6,
  },
  WIF: {
    symbol: "WIF",
    name: "dogwifhat",
    coingeckoId: "dogwifcoin",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    decimals: 6,
  },
};

const cache = new Map();
function getCached(key) {
  const hit = cache.get(key);
  if (!hit || Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}
function setCached(key, value, ttlMs = 30_000) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

async function fetchJson(url, headers = {}, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "SolPayBlink-Consumer/1.0",
        ...headers,
      },
    });
    if (res.status === 429 && attempt < retries) {
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      continue;
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status} from ${url}: ${txt.slice(0, 140)}`);
    }
    return res.json();
  }
}

export function isValidSolanaAddress(addr) {
  return typeof addr === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr.trim());
}

export function buildSolanaPayUri({ recipient, amount, splToken = null, label = "SolPayBlink", message = "" }) {
  if (!isValidSolanaAddress(recipient)) {
    throw new Error("Valid Solana recipient address is required.");
  }
  const params = new URLSearchParams();
  if (Number.isFinite(amount) && amount > 0) {
    params.set("amount", String(Number(amount.toFixed(6))));
  }
  if (splToken) {
    params.set("spl-token", splToken);
  }
  if (label) params.set("label", label);
  if (message) params.set("message", message);
  return `solana:${recipient.trim()}?${params.toString()}`;
}

async function fetchSimplePrices(ids, env = {}) {
  const proKey = env.COINGECKO_PRO_API_KEY || env.COINGECKO_API_KEY || "";
  const joined = ids.join(",");
  const cacheKey = `simple:${proKey ? "pro" : "pub"}:${joined}`;
  const hit = getCached(cacheKey);
  if (hit) return hit;

  const qs = `/simple/price?ids=${encodeURIComponent(joined)}&vs_currencies=usd&include_24hr_change=true`;
  if (proKey) {
    try {
      const data = await fetchJson(`${COINGECKO_PRO_BASE}${qs}`, { "x-cg-pro-api-key": proKey });
      return setCached(cacheKey, { data, source: "coingecko_pro" });
    } catch {
      // fall back
    }
  }
  const data = await fetchJson(`${COINGECKO_PUB_BASE}${qs}`);
  return setCached(cacheKey, { data, source: "coingecko_public" });
}

export async function getPaymentQuote({
  token = "SOL",
  usdAmount = 25,
  recipient = "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
  label = "SolPayBlink Checkout",
  message = "Instant Solana Pay via CoinGecko live rate",
} = {}, env = {}) {
  const cleanUsd = Math.max(Number(usdAmount) || 0, 0.01);
  const key = token.trim().toUpperCase();
  const preset = POPULAR_SOLANA_TOKENS[key];

  let priceUsd = 0;
  let change24h = 0;
  let symbol = key;
  let name = key;
  let mint = null;
  let source = "coingecko_public";
  let liquidityUsd = null;

  if (preset) {
    const res = await fetchSimplePrices([preset.coingeckoId], env);
    source = res.source;
    const entry = res.data?.[preset.coingeckoId] || {};
    priceUsd = Number(entry.usd || 0);
    change24h = Number(entry.usd_24h_change || 0);
    symbol = preset.symbol;
    name = preset.name;
    mint = preset.mint;
  } else if (isValidSolanaAddress(token)) {
    const gt = await fetchJson(`${GECKO_TERMINAL_BASE}/networks/solana/tokens/${token.trim()}`);
    const attrs = gt?.data?.attributes || {};
    priceUsd = Number(attrs.price_usd || 0);
    symbol = attrs.symbol || "SPL";
    name = attrs.name || symbol;
    mint = token.trim();
    liquidityUsd = Number(attrs.total_reserve_in_usd || 0);
    source = "geckoterminal_public";
  } else {
    throw new Error(`Unsupported token '${token}'. Choose SOL, USDC, JUP, BONK, RAY, WIF, or paste a Solana SPL mint.`);
  }

  if (priceUsd <= 0) {
    throw new Error(`Could not resolve live USD price for ${symbol}.`);
  }

  const tokenAmount = cleanUsd / priceUsd;
  const solanaPayUri = buildSolanaPayUri({
    recipient,
    amount: tokenAmount,
    splToken: mint,
    label,
    message,
  });

  return {
    timestamp: new Date().toISOString(),
    source,
    token: { symbol, name, mint, priceUsd, change24hPct: Number(change24h.toFixed(2)), liquidityUsd },
    usdAmount: Number(cleanUsd.toFixed(2)),
    tokenAmount: Number(tokenAmount.toFixed(6)),
    recipient: recipient.trim(),
    solanaPayUri,
    solscanRecipient: `https://solscan.io/account/${recipient.trim()}`,
  };
}

export async function getConsumerWallet(address, env = {}) {
  const addr = (address || "").trim();
  if (!isValidSolanaAddress(addr)) {
    throw new Error("Invalid Solana wallet address.");
  }
  const rpcUrl = env.SOLANA_RPC_URL || SOLANA_RPC_DEFAULT;
  const rpc = async (method, params) => {
    const r = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    const j = await r.json();
    return j.result;
  };

  const [balRes, tokRes, pricesRes] = await Promise.all([
    rpc("getBalance", [addr, { commitment: "confirmed" }]),
    rpc("getParsedTokenAccountsByOwner", [
      addr,
      { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" },
      { encoding: "jsonParsed" },
    ]),
    fetchSimplePrices(["solana", "usd-coin", "jupiter-exchange-solana", "bonk"], env).catch(() => ({ data: {} })),
  ]);

  const solBalance = Number(((balRes?.value || 0) / LAMPORTS_PER_SOL).toFixed(4));
  const solPrice = Number(pricesRes.data?.solana?.usd || 0);
  const solUsd = Number((solBalance * solPrice).toFixed(2));

  const mintToPreset = Object.values(POPULAR_SOLANA_TOKENS).reduce((acc, t) => {
    if (t.mint) acc[t.mint] = t;
    return acc;
  }, {});

  const holdings = [
    { symbol: "SOL", amount: solBalance, priceUsd: solPrice, valueUsd: solUsd, mint: null },
  ];

  for (const acc of tokRes?.value || []) {
    const info = acc?.account?.data?.parsed?.info;
    const amt = Number(info?.tokenAmount?.uiAmount || 0);
    if (amt <= 0) continue;
    const preset = mintToPreset[info?.mint];
    const pUsd = preset ? Number(pricesRes.data?.[preset.coingeckoId]?.usd || 0) : 0;
    holdings.push({
      symbol: preset ? preset.symbol : `${info.mint.slice(0, 4)}...${info.mint.slice(-4)}`,
      amount: amt,
      priceUsd: pUsd,
      valueUsd: Number((amt * pUsd).toFixed(2)),
      mint: info.mint,
    });
  }

  const totalUsd = Number(holdings.reduce((s, h) => s + h.valueUsd, 0).toFixed(2));
  return {
    address: addr,
    totalUsd,
    holdings: holdings.slice(0, 12),
    solscanUrl: `https://solscan.io/account/${addr}`,
  };
}
