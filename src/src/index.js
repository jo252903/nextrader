

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/") {
      return new Response("NEXTRADER est en ligne !", {
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    if (url.pathname === "/webhook" && request.method === "POST") {
      const update = await request.json();

      if (update.message) {
        const chatId = update.message.chat.id;
        const message = update.message.text || "";

        let reply = "Bienvenue sur NEXTRADER !";
        const portfolio = await env.NEXTRADER_DATA.get("portfolio", "json") || {
  initialCapital: 1000,
  cash: 1000,
  equity: 1000,
  trades: [],
  updatedAt: new Date().toISOString()
};

await env.NEXTRADER_DATA.put("portfolio", JSON.stringify(portfolio));

const paused = (await env.NEXTRADER_DATA.get("paused")) === "true";
const currentPaused = paused;
        if (message === "/start") {
          reply = "NEXTRADER est démarré en mode simulation. Aucun argent réel ne sera utilisé.";
        } else if (message === "/status") {
          reply = `NEXTRADER est ${currentPaused ? "en pause" : "actif"}. Mode : simulation. Solde : ${portfolio.cash.toFixed(2)} €. Valeur du portefeuille : ${portfolio.equity.toFixed(2)} €. Trades : ${portfolio.trades.length}.`;

        } else if (message === "/markets") {
          reply = "Marchés surveillés : BTC/EUR, ETH/EUR et SOL/EUR.";
    } else if (message === "/pause") {
  await env.NEXTRADER_DATA.put("paused", "true");
  reply = "NEXTRADER est en pause.";
} else if (message === "/resume") {
  await env.NEXTRADER_DATA.put("paused", "false");
  reply = "NEXTRADER est de nouveau actif.";
  } else if (message === "/prices") {
        const symbols = ["BTC-EUR", "ETH-EUR", "SOL-EUR"];
        const prices = await Promise.all(symbols.map(async (symbol) => {
          try {
            const response = await fetch(`https://api.exchange.coinbase.com/products/${symbol}/ticker`, {
  headers: {
    "Accept": "application/json"
  }
});


            if (!response.ok) return `${symbol} : erreur HTTP ${response.status}`;

            const data = await response.json();
            return `${symbol} : ${Number(data.price).toFixed(2)} €`;
          } catch {
            return `${symbol} : erreur de récupération`;
          }
        }));
        reply = "Cours Coinbase :\n" + prices.join("\n");

    }  else if (message === "/performance") {
  reply = `Performances :
Capital initial : ${portfolio.initialCapital.toFixed(2)} €
Solde : ${portfolio.cash.toFixed(2)} €
Valeur du portefeuille : ${portfolio.equity.toFixed(2)} €
Trades : ${portfolio.trades.length}
Résultat : ${(portfolio.equity - portfolio.initialCapital).toFixed(2)} €`;

   } else if (message === "/history") {
        reply = "Historique : aucun trade simulé pour le moment.";



 } else if (message === "/help") {
          reply = "Commandes : /start /status /markets /prices /performance /history /pause /resume /settings /help";
        } else {
          reply = "Commande inconnue. Utilise /help.";
        }

        const telegramResponse = await fetch(
  `https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: reply
    })
  }
);

const telegramResult = await telegramResponse.json();

console.log("Réponse Telegram : " + JSON.stringify(telegramResult));


      
      }

      return new Response("OK");
    }

    return new Response("NEXTRADER : page introuvable", { status: 404 });
   },

  async scheduled(event, env, ctx) {
    const paused = (await env.NEXTRADER_DATA.get("paused")) === "true";

    if (paused) {
      console.log("NEXTRADER est en pause.");
      return;
    }

    console.log("NEXTRADER : déclenchement automatique reçu. Mode simulation.");
  }
};




