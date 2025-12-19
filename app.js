// --- STATO SESSIONE ---

let sessionPnL = 0; // profit/loss in € rispetto all'inizio sessione

// --- SESSION SETUP ELEMENTS ---

const bankrollInput = document.getElementById("bankroll");
const sessionBudgetInput = document.getElementById("sessionBudget");
const betSizeInput = document.getElementById("betSize");
const stopLossInput = document.getElementById("stopLoss");
const winTargetInput = document.getElementById("winTarget");
const sessionSummaryDiv = document.getElementById("sessionSummary");
const saveSetupBtn = document.getElementById("saveSetupBtn");

// Stato sessione live
const sessionPnlValueEl = document.getElementById("sessionPnlValue");
const sessionLimitsTextEl = document.getElementById("sessionLimitsText");
const sessionProgressBarEl = document.getElementById("sessionProgressBar");
const progressMinLabelEl = document.getElementById("progressMinLabel");
const progressMaxLabelEl = document.getElementById("progressMaxLabel");

const btnWin = document.getElementById("btnWin");
const btnLoss = document.getElementById("btnLoss");
const btnPush = document.getElementById("btnPush");
const btnResetSession = document.getElementById("btnResetSession");

// --- FUNZIONI DI STATO SESSIONE ---

function updateSessionUi() {
  const stopLoss = parseFloat(stopLossInput.value || "-0") || 0;
  const winTarget = parseFloat(winTargetInput.value || "0") || 0;

  sessionPnlValueEl.textContent = `${sessionPnL.toFixed(2)}€`;
  sessionLimitsTextEl.textContent = `Stop: ${stopLoss.toFixed(
    2
  )}€ / Target: +${winTarget.toFixed(2)}€`;
  progressMinLabelEl.textContent = `${stopLoss.toFixed(2)}€`;
  progressMaxLabelEl.textContent = `+${winTarget.toFixed(2)}€`;

  // calcolo progress bar
  let min = stopLoss;
  let max = winTarget;

  if (min >= max) {
    // fallback se configurazione assurda
    min = -1;
    max = 1;
  }

  let perc = ((sessionPnL - min) / (max - min)) * 100;
  if (perc < 0) perc = 0;
  if (perc > 100) perc = 100;

  sessionProgressBarEl.style.width = `${perc}%`;

  // colore in base a PnL
  if (sessionPnL > 0) {
    sessionProgressBarEl.style.background =
      "linear-gradient(to right, #22c55e, #4ade80)";
  } else if (sessionPnL < 0) {
    sessionProgressBarEl.style.background =
      "linear-gradient(to right, #ef4444, #f97316)";
  } else {
    sessionProgressBarEl.style.background =
      "linear-gradient(to right, #f97316, #22c55e)";
  }
}

function updateSessionSummary() {
  const bankroll = parseFloat(bankrollInput.value || "0");
  const sessionBudget = parseFloat(sessionBudgetInput.value || "0");
  const betSize = parseFloat(betSizeInput.value || "0");

  if (!bankroll || !sessionBudget || !betSize) {
    sessionSummaryDiv.textContent =
      "Compila bankroll, budget sessione e puntata fissa.";
    updateSessionUi();
    return;
  }

  const maxHands = Math.floor(sessionBudget / betSize);
  const stopLoss = parseFloat(stopLossInput.value || "-0") || 0;
  const winTarget = parseFloat(winTargetInput.value || "0") || 0;

  sessionSummaryDiv.innerHTML =
    `Bankroll totale: <strong>${bankroll.toFixed(2)}€</strong><br>` +
    `Budget per questa sessione: <strong>${sessionBudget.toFixed(
      2
    )}€</strong><br>` +
    `Puntata fissa: <strong>${betSize.toFixed(
      2
    )}€</strong> → circa <strong>${maxHands}</strong> mani “base” a disposizione.<br>` +
    `Stop loss: <strong>${stopLoss.toFixed(
      2
    )}€</strong> rispetto all’inizio sessione (se lo raggiungi: STOP).<br>` +
    `Target vincita: <strong>+${winTarget.toFixed(
      2
    )}€</strong> (se lo raggiungi: chiudi la sessione da vincente).`;

  updateSessionUi();
}

saveSetupBtn.addEventListener("click", () => {
  updateSessionSummary();
});

// Pulsanti stato sessione
btnWin.addEventListener("click", () => {
  const betSize = parseFloat(betSizeInput.value || "0") || 0;
  sessionPnL += betSize;
  updateSessionUi();
});

btnLoss.addEventListener("click", () => {
  const betSize = parseFloat(betSizeInput.value || "0") || 0;
  sessionPnL -= betSize;
  updateSessionUi();
});

btnPush.addEventListener("click", () => {
  // Nessuna variazione: mano neutra
  updateSessionUi();
});

btnResetSession.addEventListener("click", () => {
  sessionPnL = 0;
  updateSessionUi();
});

// --- BASIC STRATEGY ENGINE ---

const playerCardsInput = document.getElementById("playerCards");
const dealerCardSelect = document.getElementById("dealerCard");
const suggestBtn = document.getElementById("suggestBtn");
const newHandBtn = document.getElementById("newHandBtn");
const actionOutputDiv = document.getElementById("actionOutput");

function parseCard(str) {
  const c = str.trim().toUpperCase();
  if (!c) return null;
  if (["J", "Q", "K"].includes(c)) return c;
  if (c === "A") return "A";
  const n = parseInt(c, 10);
  if (isNaN(n) || n < 2 || n > 10) return null;
  return String(n);
}

function getRecommendationJS(
  playerCardsRaw,
  dealerCardRaw,
  canSplit = true,
  canDouble = true
) {
  // normalizza le carte del giocatore
  const normed = [];
  for (let c of playerCardsRaw) {
    const card = parseCard(c);
    if (!card) return { error: `Carta non valida: "${c}"` };
    normed.push(card);
  }

  // dealer
  const dealerCard = parseCard(dealerCardRaw);
  if (!dealerCard) return { error: "Carta del banco non valida." };
  const dealerVal =
    dealerCard === "A"
      ? 11
      : ["J", "Q", "K"].includes(dealerCard)
      ? 10
      : parseInt(dealerCard, 10);

  // calcolo totale giocatore
  let aces = 0;
  let nonAcesTotal = 0;
  for (let c of normed) {
    if (c === "A") {
      aces += 1;
    } else if (["J", "Q", "K"].includes(c)) {
      nonAcesTotal += 10;
    } else {
      nonAcesTotal += parseInt(c, 10);
    }
  }
  let total = nonAcesTotal + aces; // tutte le A come 1
  let soft = false;
  if (aces > 0 && total + 10 <= 21) {
    soft = true;
    total = total + 10; // una A vale 11
  }

  // coppia?
  let isPair = false;
  let pairRank = null;
  if (normed.length === 2) {
    const vals = normed.map((c) => {
      if (c === "A") return "A";
      if (["J", "Q", "K"].includes(c)) return 10;
      const n = parseInt(c, 10);
      return n === 10 ? 10 : n;
    });
    if (vals[0] === vals[1]) {
      isPair = true;
      pairRank = vals[0];
    }
  }

  function hardStrategy(t, d, canDoubleLocal) {
    if (t <= 8) return "Hit";
    if (t === 9) {
      if (d >= 3 && d <= 6 && canDoubleLocal) return "Double";
      return "Hit";
    }
    if (t === 10) {
      if (d >= 2 && d <= 9 && canDoubleLocal) return "Double";
      return "Hit";
    }
    if (t === 11) {
      if (d >= 2 && d <= 10 && canDoubleLocal) return "Double";
      return "Hit";
    }
    if (t === 12) {
      if (d >= 4 && d <= 6) return "Stand";
      return "Hit";
    }
    if (t >= 13 && t <= 16) {
      if (d >= 2 && d <= 6) return "Stand";
      return "Hit";
    }
    if (t >= 17) return "Stand";
  }

  function softStrategy(t, d, canDoubleLocal) {
    if (t === 13 || t === 14) {
      // A2, A3
      if (d >= 5 && d <= 6 && canDoubleLocal) return "Double";
      return "Hit";
    }
    if (t === 15 || t === 16) {
      // A4, A5
      if (d >= 4 && d <= 6 && canDoubleLocal) return "Double";
      return "Hit";
    }
    if (t === 17) {
      // A6
      if (d >= 3 && d <= 6 && canDoubleLocal) return "Double";
      return "Hit";
    }
    if (t === 18) {
      // A7
      if (d >= 3 && d <= 6 && canDoubleLocal) return "Double";
      if ([2, 7, 8].includes(d)) return "Stand";
      return "Hit"; // 9,10,11(A)
    }
    if (t >= 19) return "Stand";
  }

  // logica coppie
  if (isPair && canSplit) {
    if (pairRank === "A" || pairRank === 8) {
      return { action: "Split", type: "pair", total, soft, dealerVal };
    }
    if (pairRank === 10) {
      return { action: "Stand", type: "pair", total, soft, dealerVal };
    }
    if (pairRank === 5) {
      const act = hardStrategy(10, dealerVal, canDouble);
      return {
        action: act,
        type: "pair-as-hard",
        total: 10,
        soft: false,
        dealerVal,
      };
    }
    if (pairRank === 2 || pairRank === 3) {
      if (dealerVal >= 4 && dealerVal <= 7) {
        return { action: "Split", type: "pair", total, soft, dealerVal };
      } else {
        return {
          action: "Hit",
          type: "pair-no-split",
          total,
          soft,
          dealerVal,
        };
      }
    }
    if (pairRank === 6) {
      if (dealerVal >= 2 && dealerVal <= 6) {
        return { action: "Split", type: "pair", total, soft, dealerVal };
      } else {
        const act = hardStrategy(12, dealerVal, canDouble);
        return {
          action: act,
          type: "pair-as-hard",
          total: 12,
          soft: false,
          dealerVal,
        };
      }
    }
    if (pairRank === 7) {
      if (dealerVal >= 2 && dealerVal <= 7) {
        return { action: "Split", type: "pair", total, soft, dealerVal };
      } else {
        const act = hardStrategy(14, dealerVal, canDouble);
        return {
          action: act,
          type: "pair-as-hard",
          total: 14,
          soft: false,
          dealerVal,
        };
      }
    }
    if (pairRank === 9) {
      if (
        (dealerVal >= 2 && dealerVal <= 6) ||
        dealerVal === 8 ||
        dealerVal === 9
      ) {
        return { action: "Split", type: "pair", total, soft, dealerVal };
      } else {
        return { action: "Stand", type: "pair", total, soft, dealerVal };
      }
    }
  }

  // niente split o split non consigliato: soft vs hard
  if (soft) {
    const act = softStrategy(total, dealerVal, canDouble);
    return { action: act, type: "soft", total, soft: true, dealerVal };
  } else {
    const act = hardStrategy(total, dealerVal, canDouble);
    return { action: act, type: "hard", total, soft: false, dealerVal };
  }
}

suggestBtn.addEventListener("click", (e) => {
  e.preventDefault();
  const raw = playerCardsInput.value.split(",").map((s) => s.trim()).filter(Boolean);
  const dealer = dealerCardSelect.value;

  if (raw.length === 0) {
    actionOutputDiv.innerHTML =
      '<span class="highlight">Errore:</span> Inserisci almeno una carta.';
    return;
  }

  const result = getRecommendationJS(raw, dealer, true, true);
  if (result.error) {
    actionOutputDiv.innerHTML = `<span class="highlight">Errore:</span> ${result.error}`;
    return;
  }

  const { action, type, total, soft, dealerVal } = result;
  let tipoManoText = "";
  if (type === "pair" || type === "pair-no-split" || type === "pair-as-hard") {
    tipoManoText = "Coppia";
  } else if (soft) {
    tipoManoText = "Mano soft (con As che vale 11)";
  } else {
    tipoManoText = "Mano dura";
  }

  const dealerText = dealerVal === 11 ? "A" : dealerVal;
  actionOutputDiv.innerHTML =
    `<div><span class="highlight">Tipo mano:</span> ${tipoManoText}, totale giocatore: <strong>${total}</strong>, carta banco: <strong>${dealerText}</strong></div>` +
    `<div style="margin-top:4px;"><span class="highlight">Mossa consigliata:</span> ${action}</div>` +
    `<div class="small" style="margin-top:4px;">Applica SEMPRE questa regola, a prescindere dall'esito della mano singola. La strategia è pensata sul lungo periodo, non sulla singola botta di fortuna.</div>`;
});

newHandBtn.addEventListener("click", () => {
  playerCardsInput.value = "";
  actionOutputDiv.textContent = "";
});

// inizializza riepilogo e UI
updateSessionSummary();
