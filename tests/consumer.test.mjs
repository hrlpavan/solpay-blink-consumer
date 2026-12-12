import assert from "node:assert/strict";
import { buildSolanaPayUri, isValidSolanaAddress } from "../src/core/consumer.mjs";

assert.equal(isValidSolanaAddress("vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg"), true);
assert.equal(isValidSolanaAddress("bad"), false);

const uriSol = buildSolanaPayUri({
  recipient: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
  amount: 0.25,
  label: "Coffee",
});
assert.ok(uriSol.startsWith("solana:vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg?"));
assert.ok(uriSol.includes("amount=0.25"));
assert.ok(!uriSol.includes("spl-token="));

const uriUsdc = buildSolanaPayUri({
  recipient: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
  amount: 25,
  splToken: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
});
assert.ok(uriUsdc.includes("spl-token=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"));

console.log("All SolPayBlink Consumer tests passed.");
