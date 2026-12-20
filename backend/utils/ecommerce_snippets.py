"""Integration code generated for merchants who embed a Monity e-commerce link in their site."""
import json

HTML_TEMPLATE = """<!-- Monity World - Paiement e-commerce : collez ce bloc dans la page de paiement de votre site -->
<div id="monity-pay" style="max-width:360px;font-family:sans-serif">
  <label>Numéro de téléphone du client<input id="monity-phone" type="tel" placeholder="+243..." style="width:100%"></label>
  <label>E-mail du client<input id="monity-email" type="email" placeholder="client@exemple.com" style="width:100%"></label>
  <label>Prix<input id="monity-amount" type="number" min="0" step="0.01" style="width:100%"__AMOUNT_ATTRS__></label>
  <label>Monnaie utilisée<input id="monity-currency" type="text" maxlength="3" style="width:100%"__CURRENCY_ATTRS__></label>
  <button id="monity-btn" type="button" style="margin-top:8px;width:100%">Payer avec Monity</button>
  <p id="monity-status" style="font-size:14px"></p>
</div>
<script>
(function () {
  var LINK = __LINK__, ORIGIN = __ORIGIN__;

  // Le site peut remplir les zones automatiquement :
  //   MonityPay.fill({ phone: "+243...", email: "client@x.com", amount: 25.5, currency: "USD" });
  //   MonityPay.pay({ ..., ref: "COMMANDE-1042" });   // ouvre directement la confirmation
  // Résultat : fonction window.onMonityResult(result) ou événement "monity:result".
  function el(id) { return document.getElementById(id); }
  function fill(d) {
    if (d.phone != null) el("monity-phone").value = d.phone;
    if (d.email != null) el("monity-email").value = d.email;
    if (d.amount != null) el("monity-amount").value = d.amount;
    if (d.currency != null) el("monity-currency").value = d.currency;
  }
  function pay(d) {
    if (d) fill(d);
    var phone = el("monity-phone").value.trim(), email = el("monity-email").value.trim();
    if (!phone && !email) { el("monity-status").textContent = "Téléphone ou e-mail requis."; return; }
    var q = new URLSearchParams({
      phone: phone, email: email,
      amount: el("monity-amount").value, currency: el("monity-currency").value,
      ref: (d && d.ref) || "", embed: "1", site: location.origin
    });
    var w = window.open(ORIGIN + "/ecommerce/" + LINK + "?" + q.toString(), "monity_pay",
      "width=460,height=720");
    if (!w) el("monity-status").textContent = "Autorisez les fenêtres pop-up pour payer.";
  }
  window.addEventListener("message", function (e) {
    if (e.origin !== ORIGIN || !e.data || e.data.type !== "monity:result") return;
    var r = e.data.result;  // { status: "succeeded"|"failed", transaction_id, amount, currency, order_ref, reason }
    el("monity-status").textContent = r.status === "succeeded"
      ? "Paiement confirmé (" + r.transaction_id + ")" : "Paiement échoué : " + (r.reason || "");
    if (typeof window.onMonityResult === "function") window.onMonityResult(r);
    document.dispatchEvent(new CustomEvent("monity:result", { detail: r }));
  });
  el("monity-btn").addEventListener("click", function () { pay(); });
  window.MonityPay = { fill: fill, pay: pay };
})();
</script>
"""

PHP_TEMPLATE = """<?php
// Monity World - réception de la confirmation / de l'échec du paiement (webhook).
// Enregistrée comme webhook_url du lien. Vérifie la signature avant de traiter la commande.
$secret  = __SECRET__;
$payload = file_get_contents('php://input');
$sig     = $_SERVER['HTTP_X_MONITY_SIGNATURE'] ?? '';
if (!hash_equals(hash_hmac('sha256', $payload, $secret), $sig)) { http_response_code(401); exit; }

$event = json_decode($payload, true);
if ($event['event'] === 'payment.succeeded') {
    // Marquer la commande $event['order_ref'] comme payée ($event['transaction_id'], $event['amount'], $event['currency'])
} else {
    // payment.failed : $event['reason'] contient le motif
}
http_response_code(200);
"""

NODE_TEMPLATE = """// Monity World - réception de la confirmation / de l'échec du paiement (webhook), Node.js + Express.
const crypto = require('crypto');
const express = require('express');
const app = express();
const SECRET = __SECRET__;

app.post('/monity-webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const expected = crypto.createHmac('sha256', SECRET).update(req.body).digest('hex');
  const sig = req.get('X-Monity-Signature') || '';
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return res.sendStatus(401);
  }
  const event = JSON.parse(req.body.toString());
  if (event.event === 'payment.succeeded') {
    // Marquer la commande event.order_ref comme payée (event.transaction_id, event.amount, event.currency)
  } else {
    // payment.failed : event.reason contient le motif
  }
  res.sendStatus(200);
});
app.listen(3000);
"""


def build_snippets(link: dict, origin: str) -> dict:
    amount_attrs = ""
    currency_attrs = ""
    if link.get("fixed_amount"):
        amount_attrs = f' value="{link["fixed_amount"]}" readonly'
    if not link.get("is_permanent"):
        currency_attrs = f' value="{link["currency"]}" readonly'
    else:
        currency_attrs = f' value="{link["currency"]}"'
    html = (HTML_TEMPLATE
            .replace("__LINK__", json.dumps(link["link_code"]))
            .replace("__ORIGIN__", json.dumps(origin))
            .replace("__AMOUNT_ATTRS__", amount_attrs)
            .replace("__CURRENCY_ATTRS__", currency_attrs))
    secret = json.dumps(link.get("webhook_secret", ""))
    return {
        "html": html,
        "php": PHP_TEMPLATE.replace("__SECRET__", secret),
        "node": NODE_TEMPLATE.replace("__SECRET__", secret),
    }
