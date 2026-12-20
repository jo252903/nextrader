async function scanKrakenMarkets() {
  try {
    const pairsResponse = await fetch(
      "https://api.kraken.com/0/public/AssetPairs"
    );

    if (!pairsResponse.ok) {
      throw new Error("Impossible de récupérer les marchés Kraken");
    }

    const pairsData = await pairsResponse.json();

    if (pairsData.error?.length) {
      throw new Error(pairsData.error.join(", "));
    }

    const eurPairs = Object.entries(pairsData.result)
      .filter(([key, pair]) =>
        pair.quote === "ZEUR" &&
        pair.status === "online" &&
        pair.wsname?.endsWith("/EUR")
      );

    const candidates = [];

    for (let i = 0; i < eurPairs.length; i += 20) {
      const batch = eurPairs.slice(i, i + 20);
      const pairNames = batch.map(([key]) => key).join(",");

      const tickerResponse = await fetch(
        `https://api.kraken.com/0/public/Ticker?pair=${pairNames}`
      );

      if (!tickerResponse.ok) continue;

      const tickerData = await tickerResponse.json();

      if (tickerData.error?.length) continue;

      for (const [key, pair] of batch) {
        const ticker = tickerData.result[key];

        if (!ticker) continue;

        const price = Number(ticker.c[0]);
        const volume24h = Number(ticker.v[1]) * price;

        if (
          Number.isFinite(price) &&
          Number.isFinite(volume24h) &&
          price > 0 &&
          volume24h >= 50000
        ) {
          candidates.push({
            key,
            market: pair.wsname,
            price,
            volume24h
          });
        }
      }
    }

    candidates.sort((a, b) => b.volume24h - a.volume24h);

    const selectedMarkets = candidates.slice(0, 15);
    const opportunities = [];

    for (const market of selectedMarkets) {
      await new Promise(resolve => setTimeout(resolve, 500));

      try {
        const response = await fetch(
          `https://api.kraken.com/0/public/OHLC?pair=${market.key}&interval=5`
        );

        if (!response.ok) continue;

        const data = await response.json();

        if (data.error?.length) continue;

        const resultKey = Object.keys(data.result)
          .find(key => key !== "last");

        if (!resultKey) continue;

        const candles = data.result[resultKey]
          .sort((a, b) => Number(a[0]) - Number(b[0]));

        const completed = candles.slice(0, -1);

        if (completed.length < 289) continue;

        const latestClose = Number(
          completed[completed.length - 1][4]
        );

        const previousClose = Number(
          completed[completed.length - 289][4]
        );

        if (
          !Number.isFinite(latestClose) ||
          !Number.isFinite(previousClose) ||
          previousClose <= 0
        ) continue;

        const change24h =
          ((latestClose - previousClose) / previousClose) * 100;

        if (change24h >= 0.8) {
          opportunities.push({key: market.key,
            market: market.market,
            price: market.price,
            change24h,
            volume24h: market.volume24h
          });
        }
      } catch (error) {
        console.log(
          `${market.market} : ${error.message}`
        );
      }
    }

    return opportunities
      .sort((a, b) => b.volume24h - a.volume24h)
      .slice(0, 10);

  } catch (error) {
    console.log("Erreur scanner Kraken : " + error.message);
    return [];
  }
}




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
       await env.NEXTRADER_DATA.put("telegram_chat_id", String(chatId));
 const message = update.message.text || "";

        let reply = "Bienvenue sur NEXTRADER !";
        const portfolio = await env.NEXTRADER_DATA.get("portfolio", "json") || {
  initialCapital: 1000,positions:{},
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
} else if (message === "/positions") {
  const symbols = Object.keys(portfolio.positions);

  if (symbols.length === 0) {
    reply = "Aucune position ouverte.";
  } else {
    const positions = await Promise.all(symbols.map(async (symbol) => {
      try {
        const pair = portfolio.positions[symbol].pair ||
    (symbol === "BTC-EUR" ? "XBTEUR" :
    symbol === "ETH-EUR" ? "ETHEUR" : "SOLEUR");


        const response = await fetch(
          `https://api.kraken.com/0/public/Ticker?pair=${pair}`
        );

        const data = await response.json();
        const resultKey = Object.keys(data.result || {})[0];

        if (!response.ok || data.error?.length || !resultKey) {
          return `${symbol} : cours indisponible`;
        }

        const price = Number(data.result[resultKey].c[0]);
        const position = portfolio.positions[symbol];
        const value = position.quantity * price * 0.996;
        const profit = value - position.invested;

        return `${symbol}
Prix d'achat : ${position.entryPrice.toFixed(2)} €
Cours actuel : ${price.toFixed(2)} €
Gain/perte estimé : ${profit.toFixed(2)} €`;
      } catch {
        return `${symbol} : erreur de récupération`;
      }
    }));

    reply = "POSITIONS OUVERTES :\n\n" + positions.join("\n\n");
  }

        } else if (message === "/markets") {
          reply = "Marchés surveillés : BTC/EUR, ETH/EUR et SOL/EUR.";
   
       } else if (message === "/scan") {
  const opportunities = await scanKrakenMarkets();

  if (opportunities.length === 0) {
    reply = "Aucune opportunité détectée pour le moment.";
  } else {
    reply = "🚀 TOP 10 DES MARCHÉS À SURVEILLER :\n\n" +
      opportunities.map((market, index) =>
        `${index + 1}. ${market.market}\n` +
        `Prix : ${market.price}\n` +
        `Variation 24h : ${market.change24h.toFixed(2)} %`
      ).join("\n\n");
  }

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
    const pair = symbol === "BTC-EUR" ? "XBTEUR" :
      symbol === "ETH-EUR" ? "ETHEUR" : "SOLEUR";

    const response = await fetch(
      `https://api.kraken.com/0/public/Ticker?pair=${pair}`,
      {
        headers: {
          "Accept": "application/json"
        }
      }
    );

    if (!response.ok) {
      return `${symbol} : erreur HTTP ${response.status}`;
    }

    const data = await response.json();

    if (data.error && data.error.length > 0) {
      return `${symbol} : erreur Kraken`;
    }

    const resultKey = Object.keys(data.result || {})[0];
    const price = Number(data.result[resultKey].c[0]);

    return `${symbol} : ${price.toFixed(2)} €`;

  } catch {
    return `${symbol} : erreur de récupération`;
  }
}));

reply = "Cours Kraken :\n" + prices.join("\n");



    }  else if (message === "/performance") {
  reply = `Performances :
Capital initial : ${portfolio.initialCapital.toFixed(2)} €
Solde : ${portfolio.cash.toFixed(2)} €
Valeur du portefeuille : ${portfolio.equity.toFixed(2)} €
Trades : ${portfolio.trades.length}
Résultat : ${(portfolio.equity - portfolio.initialCapital).toFixed(2)} €`;

   } else if (message === "/history") {
      reply = portfolio.trades.length === 0
  ? "Historique : aucun trade simulé pour le moment."
  : "Historique des trades :\n\n" +
    portfolio.trades.slice(-10).reverse().map(trade =>
      `${trade.type} | ${trade.symbol}\nPrix : ${trade.entryPrice.toFixed(2)} €\n` +
      (trade.type === "VENTE"
        ? `Prix de vente : ${trade.exitPrice.toFixed(2)} €\nRésultat : ${trade.profit.toFixed(2)} €`
        : `Montant investi : ${trade.invested.toFixed(2)} €`)
    ).join("\n\n");



} else if (message === "/test") {
  reply = "🔔 Test de notification NEXTRADER : tout fonctionne !";
        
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

let portfolio = await env.NEXTRADER_DATA.get("portfolio", "json");

if (!portfolio) {
  portfolio = {
    initialCapital: 1000,
    cash: 1000,
    equity: 1000,
    positions: {},
    trades: [],
    updatedAt: new Date().toISOString()
  };
}

if (!portfolio.positions) {
  portfolio.positions = {};
}

if (!Array.isArray(portfolio.trades)) {
  portfolio.trades = [];
}
  await env.NEXTRADER_DATA.put("portfolio", JSON.stringify(portfolio));
const scannedMarkets = await scanKrakenMarkets();
const marketsBySymbol = new Map();

for (const market of scannedMarkets) {
    const symbol = market.market.replace("/", "-");
    marketsBySymbol.set(symbol, {
        ...market,
        market: symbol
    });
}

for (const [storedSymbol, position] of Object.entries(portfolio.positions)) {
    const symbol = storedSymbol.replace("/", "-");

    if (symbol !== storedSymbol) {
        portfolio.positions[symbol] = position;
        delete portfolio.positions[storedSymbol];
    }

    const fallbackPair =
        symbol === "BTC-EUR" ? "XBTEUR" :
        symbol === "ETH-EUR" ? "ETHEUR" :
        symbol === "SOL-EUR" ? "SOLEUR" : null;

    const pair = position.pair || fallbackPair;

    if (pair && !marketsBySymbol.has(symbol)) {
        marketsBySymbol.set(symbol, {
            market: symbol,
            key: pair
        });
    }
}

const markets = Array.from(marketsBySymbol.values());

if (markets.length === 0) {
    console.log("Aucun marché à analyser pour le moment.");
    return;
}


for (const market of markets) {
  const symbol = market.market;
  const pair = market.key;

  await new Promise(resolve => setTimeout(resolve, 1500));

  try {


const response = await fetch(
  `https://api.kraken.com/0/public/OHLC?pair=${pair}&interval=5`,
  {
    headers: {
      "Accept": "application/json"
    }
  }
);

if (!response.ok) {
  const errorDetails = await response.text();
  console.log(`${symbol} : erreur HTTP ${response.status} - ${errorDetails}`);
  continue;
}

const candlesData = await response.json();

if (candlesData.error && candlesData.error.length > 0) {
  console.log(`${symbol} : erreur Kraken - ${candlesData.error.join(", ")}`);
  continue;
}

const resultKey = Object.keys(candlesData.result).find(key => key !== "last");
const candles = candlesData.result[resultKey] || [];
const sorted = candles.sort((a, b) => Number(a[0]) - Number(b[0]));
const closes = sorted.slice(0, -1).map(candle => Number(candle[4]));






    if (closes.length < 50) {
      console.log(`${symbol} : données insuffisantes`);
      continue;
    }

    const ema = (values, period) => {
      const multiplier = 2 / (period + 1);
      let result = values.slice(0, period)
        .reduce((sum, value) => sum + value, 0) / period;

      for (let i = period; i < values.length; i++) {
        result = (values[i] - result) * multiplier + result;
      }

      return result;
    };const ema9 = ema(closes, 9);
const ema21 = ema(closes, 21);
const ema50 = ema(closes, 50);


const recentChanges = closes.slice(-15).map((value, index, array) =>
  index === 0 ? 0 : value - array[index - 1]
);

const gains = recentChanges.slice(1).map(value => Math.max(value, 0));
const losses = recentChanges.slice(1).map(value => Math.max(-value, 0));

const averageGain = gains.reduce((sum, value) => sum + value, 0) / 14;
const averageLoss = losses.reduce((sum, value) => sum + value, 0) / 14;

const rsi = averageLoss === 0
  ? 100
  : 100 - (100 / (1 + averageGain / averageLoss));

let signal = "ATTENTE";

if (
  ema9 > ema21 &&
  ema21 > ema50 &&
  rsi >= 52 &&
  rsi <= 68
) {
 
  signal = "ACHAT POTENTIEL";
} else if (ema9 < ema21 && rsi >= 30 && rsi <= 50) {
  signal = "VENTE POTENTIELLE";
}
  const price = closes[closes.length - 1];
const feeRate = 0.004;
const position = portfolio.positions[symbol];
if (position) position.lastPrice = price;

const currentEquity = portfolio.cash +
    Object.values(portfolio.positions).reduce(
        (total, pos) => total + pos.quantity * pos.lastPrice,
        0
    );



if (position) {
  

  const stopLoss = position.entryPrice * 0.99;
  const takeProfit = position.entryPrice * 1.015;

  if (
    signal === "VENTE POTENTIELLE" ||
    price <= stopLoss ||
    price >= takeProfit
  ) {
    const proceeds = position.quantity * price * (1 - feeRate);
    const profit = proceeds - position.invested;

    portfolio.cash += proceeds;

    portfolio.trades.push({
      symbol,
      type: "VENTE",
      entryPrice: position.entryPrice,
      exitPrice: price,
      profit,
      date: new Date().toISOString()
    });

    delete portfolio.positions[symbol];

    console.log(`${symbol} : vente simulée. Résultat : ${profit.toFixed(2)} €`);
const chatId = await env.NEXTRADER_DATA.get("telegram_chat_id");

if (chatId) {
  try{await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: `🔴 VENTE SIMULÉE\nMarché : ${symbol}\nPrix de vente : ${price.toFixed(2)} €\nRésultat : ${profit.toFixed(2)} €`
    })
  });} catch (error) {
  console.log("Erreur notification Telegram : " + error.message);
}

}
  }
} else if (
    signal === "ACHAT POTENTIEL" &&
    portfolio.cash >= 100 &&
    Object.keys(portfolio.positions).length < 5 &&
  currentEquity > portfolio.initialCapital * 0.90


) {

  const invested = Math.min(portfolio.cash, portfolio.initialCapital * 0.10);
  const quantity = (invested * (1 - feeRate)) / price;

  portfolio.cash -= invested;

  portfolio.positions[symbol] = {
   pair: pair,
    entryPrice: price,
    lastPrice: price,
    quantity,
    invested,
    openedAt: new Date().toISOString()
  };

  portfolio.trades.push({
    symbol,
    type: "ACHAT",
    entryPrice: price,
    invested,
    date: new Date().toISOString()
  });

  console.log(`${symbol} : achat simulé à ${price.toFixed(2)} €`);
  const chatId = await env.NEXTRADER_DATA.get("telegram_chat_id");
if (chatId) {
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🟢 ACHAT SIMULÉ\nMarché : ${symbol}\nPrix d'achat : ${price.toFixed(2)} €\nMontant investi : ${invested.toFixed(2)} €`
      })
    });
  } catch (error) {
    console.log("Erreur notification achat Telegram : " + error.message);
  }
}

}

portfolio.equity = portfolio.cash +
  Object.values(portfolio.positions).reduce(
    (total, pos) => total + pos.quantity * pos.lastPrice,
    0
  );

portfolio.updatedAt = new Date().toISOString();

await env.NEXTRADER_DATA.put("portfolio", JSON.stringify(portfolio));


console.log(
  `${symbol} | Prix : ${closes[closes.length - 1]} | EMA9 : ${ema9.toFixed(2)} | EMA21 : ${ema21.toFixed(2)} | RSI : ${rsi.toFixed(2)} | Signal : ${signal}`
);

} catch (error) {
  console.log(`${symbol} : erreur ${error.message}`);
}
}


  }
};




