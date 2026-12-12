# SolPayBlink — Everyday Solana Pay Checkout & Wallet Companion

**SolPayBlink** lets anyone create instant **Solana Pay QR codes** and **shareable checkout links** priced in USD and settled in SOL, USDC, JUP, BONK, RAY, WIF, or any custom SPL token at live CoinGecko rates.

Built for the **Long Tail: Consumer Apps with CoinGecko Data** hackathon track.

---

## How CoinGecko API is Used
- **`/simple/price`** — Converts USD invoice amounts into exact token quantities (`SOL`, `USDC`, `JUP`, `BONK`, `RAY`, `WIF`) with 24h price change indicators.
- **`/networks/solana/tokens/{mint}`** — Resolves live USD price and reserve liquidity for any custom SPL token mint pasted by the user.

*Pricing data powered by [CoinGecko API](https://www.coingecko.com/en/api).*

---

## How Solana is Used
- **Solana Pay URI & QR Generation (`solana:<recipient>?amount=...&spl-token=...`)**: Spec-compliant Solana Pay links for mobile wallets (Phantom, Solflare).
- **Wallet Spending Power (`/api/wallet`)**: Connects Phantom/Solflare (or any pasted address) via Solana Mainnet RPC (`getBalance`, `getParsedTokenAccountsByOwner`) and values balances in USD.

---

## Setup & Run Locally
```bash
cp .env.example .env
npm test
npm start
```
Open `http://127.0.0.1:4176`.

## Screenshots
![SolPayBlink Checkout](assets/01-checkout-form.png)
![SolPayBlink Solana Pay QR](assets/02-solana-pay-qr.png)
