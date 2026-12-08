#!/usr/bin/env node
/**
 * scripts/a2u-payment.mjs — True Pioneer A2U (App-to-User) payment reference script.
 *
 * Phase 0 spike 1 (verified from official Pi docs, 8 Dec 2026):
 * A2U flow = create -> submit -> complete, using Pi's official Node backend
 * SDK `pi-backend` (github.com/pi-apps/pi-nodejs). A2U is Testnet-only today.
 *
 * Exact Platform API calls the SDK makes:
 *   1. POST https://api.minepi.com/v2/payments
 *      Header: Authorization: Key <PI_API_KEY>
 *      Body:   { payment: { amount, memo, metadata, uid } }   -> PaymentDTO.identifier
 *   2. (SDK) builds + signs a blockchain tx from the APP wallet using
 *      PI_WALLET_PRIVATE_SEED and submits it to the Pi blockchain -> txid
 *   3. POST https://api.minepi.com/v2/payments/{payment_id}/complete
 *      Header: Authorization: Key <PI_API_KEY>
 *      Body:   { txid }
 * Recovery: GET /v2/payments/incomplete_server_payments
 *
 * SAFETY: this script refuses to run without BOTH env secrets, and refuses
 * to move any Pi without the explicit --confirm flag. Never put the seed in
 * source code or chat — server env / Secure Vault only.
 *
 * Usage:
 *   node scripts/a2u-payment.mjs --outline                 # print the flow, do nothing
 *   node scripts/a2u-payment.mjs <uid> <amount> --confirm  # real Testnet A2U payment
 */

import PiNetwork from "pi-backend";

const [uid, amountArg, ...flags] = process.argv.slice(2);

function printOutline() {
  console.log("A2U flow (Testnet):");
  console.log("  1. createPayment({ amount, memo, metadata, uid })  -> paymentId (STORE IT FIRST)");
  console.log("  2. submitPayment(paymentId)                        -> txid (signed by app wallet)");
  console.log("  3. completePayment(paymentId, txid)                -> developer_completed = true");
  console.log("  Recovery: getIncompleteServerPayments() lists stuck A2U payments.");
}

if (!uid || uid === "--outline") {
  printOutline();
  process.exit(0);
}

const apiKey = process.env.PI_API_KEY;
const walletPrivateSeed = process.env.PI_WALLET_PRIVATE_SEED;
if (!apiKey || !walletPrivateSeed) {
  console.error(
    "Missing PI_API_KEY and/or PI_WALLET_PRIVATE_SEED in env. Refusing to run."
  );
  process.exit(1);
}

if (!flags.includes("--confirm")) {
  console.error("Refusing to move Pi without --confirm.");
  printOutline();
  process.exit(1);
}

const amount = Number(amountArg);
if (!uid || !Number.isFinite(amount) || amount <= 0) {
  console.error("Usage: node scripts/a2u-payment.mjs <uid> <amount> --confirm");
  process.exit(1);
}

const pi = new PiNetwork(apiKey, walletPrivateSeed);

const paymentId = await pi.createPayment({
  amount,
  memo: "True Pioneer task reward",
  metadata: { app: "true-pioneer" },
  uid,
});
console.log("paymentId:", paymentId, "— store this before submitting!");

const txid = await pi.submitPayment(paymentId);
console.log("txid:", txid);

const completed = await pi.completePayment(paymentId, txid);
console.log("completed:", JSON.stringify(completed.status));
