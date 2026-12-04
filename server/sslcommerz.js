"use strict";
/**
 * Minimal SSLCommerz client (https://developer.sslcommerz.com/doc/v4/).
 *
 * SSLCommerz hosts the payment page, so card numbers and mobile-wallet PINs
 * never reach Jogaar. The flow:
 *   1. createSession()  -> we get a GatewayPageURL and send the backer there.
 *   2. The backer pays; SSLCommerz POSTs the browser back to our success URL
 *      (and calls our IPN URL server-to-server) with a val_id.
 *   3. validate(val_id) -> we ask SSLCommerz directly whether the payment is
 *      real before recording anything. Callback data alone is never trusted.
 */

const HOSTS = {
  sandbox: "https://sandbox.sslcommerz.com",
  live: "https://securepay.sslcommerz.com",
};

class PaymentGatewayError extends Error {}

function createSslcommerz({ storeId, storePassword, sandbox = true, fetchImpl = fetch, timeoutMs = 20000 }) {
  if (!storeId || !storePassword) throw new Error("SSLCommerz store ID and password are required.");
  const base = sandbox ? HOSTS.sandbox : HOSTS.live;

  async function call(url, init) {
    let res;
    try {
      res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    } catch (err) {
      throw new PaymentGatewayError(`Could not reach SSLCommerz: ${err.message}`);
    }
    let data;
    try {
      data = await res.json();
    } catch (_) {
      throw new PaymentGatewayError(`SSLCommerz returned an unreadable response (HTTP ${res.status}).`);
    }
    return data;
  }

  return {
    name: "sslcommerz",
    sandbox,

    /** Starts a hosted payment and returns the page to send the backer to. */
    async createSession({ tranId, amount, productName, customer, urls }) {
      const form = new URLSearchParams({
        store_id: storeId,
        store_passwd: storePassword,
        total_amount: amount.toFixed(2),
        currency: "BDT",
        tran_id: tranId,
        success_url: urls.success,
        fail_url: urls.fail,
        cancel_url: urls.cancel,
        ipn_url: urls.ipn,
        cus_name: customer.name,
        cus_email: customer.email,
        cus_phone: customer.phone || "01700000000",
        cus_add1: "Bangladesh",
        cus_city: "Dhaka",
        cus_country: "Bangladesh",
        shipping_method: "NO",
        num_of_item: "1",
        product_name: productName.slice(0, 250),
        product_category: "Crowdfunding",
        product_profile: "non-physical-goods",
      });
      const data = await call(`${base}/gwprocess/v4/api.php`, { method: "POST", body: form });
      if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
        throw new PaymentGatewayError(`SSLCommerz refused the payment: ${data.failedreason || data.status || "unknown error"}`);
      }
      return { url: data.GatewayPageURL, sessionKey: data.sessionkey };
    },

    /** Asks SSLCommerz whether a payment really happened. */
    async validate(valId) {
      const params = new URLSearchParams({ val_id: valId, store_id: storeId, store_passwd: storePassword, format: "json" });
      const data = await call(`${base}/validator/api/validationserverAPI.php?${params}`, { method: "GET" });
      return {
        valid: data.status === "VALID" || data.status === "VALIDATED",
        status: data.status,
        tranId: data.tran_id,
        amount: Number(data.amount),
        currency: data.currency,
        cardType: data.card_type || "",
        bankTranId: data.bank_tran_id || "",
      };
    },
  };
}

/** Maps SSLCommerz card_type values (e.g. "BKASH-BKash", "VISA-Dutch Bangla") to our method names. */
function methodFromCardType(cardType = "") {
  const t = cardType.toUpperCase();
  if (t.startsWith("BKASH")) return "bKash";
  if (t.startsWith("NAGAD")) return "Nagad";
  if (t.startsWith("DBBLMOBILEB") || t.includes("ROCKET")) return "Rocket";
  if (t.startsWith("UPAY")) return "Upay";
  if (/VISA|MASTER|AMEX|UNIONPAY|DINERS|NEXUS|CARD/.test(t)) return "Card";
  if (t.includes("INTERNET") || t.includes("IB-") || t.includes("BANK")) return "Internet banking";
  return "SSLCommerz";
}

module.exports = { createSslcommerz, methodFromCardType, PaymentGatewayError };
