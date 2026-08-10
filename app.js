const ranks = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"];
const suits = ["♠", "♥", "♦", "♣"];
const rankValues = Object.fromEntries(ranks.map((rank, index) => [rank, 14 - index]));
const state = { game: "regular", players: 6, high: "A", highSuit: 0, low: "5", lowSuit: 0, suited: "s", position: "CO", street: "preflop", board: [], boardSuit: 0, aggressor: "", opponentBet: 0 };
const streetMeta = { preflop: { count: 0, label: "翻前 / Preflop" }, flop: { count: 3, label: "翻牌 / Flop" }, turn: { count: 4, label: "转牌 / Turn" }, river: { count: 5, label: "河牌 / River" } };
const tableSeats = {
  2: [[30, 82], [70, 82]],
  6: [[15, 55], [27, 18], [62, 11], [81, 42], [72, 82], [42, 88]],
  7: [[15, 55], [23, 18], [53, 11], [80, 22], [83, 59], [67, 88], [35, 88]],
  8: [[14, 56], [19, 22], [43, 11], [67, 13], [83, 33], [82, 67], [62, 88], [35, 89]],
  9: [[14, 55], [17, 27], [34, 12], [53, 11], [71, 15], [84, 39], [82, 67], [65, 88], [36, 89]]
};

function availableRanks() { return state.game === "shortdeck" ? ranks.slice(0, 9) : ranks; }
function positionName(position) {
  if (position === "UTG") return "枪口";
  if (position === "BTN") return state.game === "shortdeck" ? "庄家 / 小盲" : "庄家";
  if (position === "SB") return "小盲";
  if (position === "BB") return "大盲";
  const playerIndex = positions().filter((seat) => !["UTG", "BTN", "SB", "BB"].includes(seat)).indexOf(position);
  return playerIndex >= 0 ? `玩家${String.fromCharCode(65 + playerIndex)}` : position;
}

function renderHandPicker() {
  const selectableRanks = availableRanks();
  if (!selectableRanks.includes(state.high)) state.high = "A";
  if (!selectableRanks.includes(state.low)) state.low = "6";
  const container = document.querySelector("#hand-picker");
  const picker = (slot, label, rank, suit, otherRank, otherSuit) => {
    const suitButtons = suits.map((symbol, index) => {
      const unavailable = rank === otherRank && index === otherSuit;
      return `<button class="board-suit ${index === suit ? "active" : ""} ${index === 1 || index === 2 ? "red" : ""}" data-slot="${slot}" data-suit="${index}" type="button" ${unavailable ? "disabled" : ""}>${symbol}</button>`;
    }).join("");
    const rankButtons = selectableRanks.map((candidate) => {
      const unavailable = candidate === otherRank && suit === otherSuit;
      return `<button class="rank-button ${candidate === rank ? "selected" : ""} ${unavailable ? "unavailable" : ""}" data-slot="${slot}" data-rank="${candidate}" type="button" ${unavailable ? "disabled" : ""}>${candidate}</button>`;
    }).join("");
    return `<div class="hole-card-picker"><div class="hole-card-heading"><span>${label}</span><strong class="${suit === 1 || suit === 2 ? "red" : ""}">${rank}${suits[suit]}</strong></div><div class="board-suit-picker">${suitButtons}</div><div class="rank-picker">${rankButtons}</div></div>`;
  };
  container.innerHTML = picker("high", "第一张", state.high, state.highSuit, state.low, state.lowSuit) + picker("low", "第二张", state.low, state.lowSuit, state.high, state.highSuit);
  container.querySelectorAll(".board-suit").forEach((button) => button.addEventListener("click", () => { state[`${button.dataset.slot}Suit`] = Number(button.dataset.suit); normalizeHand(); render(); }));
  container.querySelectorAll(".rank-button").forEach((button) => button.addEventListener("click", () => { state[button.dataset.slot] = button.dataset.rank; normalizeHand(); render(); }));
}

function positions() {
  if (state.game === "shortdeck") return ["BTN", "BB"];
  return {
    6: ["UTG", "HJ", "CO", "BTN", "SB", "BB"],
    7: ["UTG", "LJ", "HJ", "CO", "BTN", "SB", "BB"],
    8: ["UTG", "UTG+1", "LJ", "HJ", "CO", "BTN", "SB", "BB"],
    9: ["UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN", "SB", "BB"]
  }[state.players];
}

function normalizeHand() {
  if (rankValues[state.low] > rankValues[state.high]) {
    [state.high, state.low] = [state.low, state.high];
    [state.highSuit, state.lowSuit] = [state.lowSuit, state.highSuit];
  }
  if (state.high === state.low && state.highSuit === state.lowSuit) state.lowSuit = (state.lowSuit + 1) % suits.length;
  state.suited = state.highSuit === state.lowSuit ? "s" : "o";
}

function handKey() { return state.high === state.low ? `${state.high}${state.low}` : `${state.high}${state.low}${state.suited}`; }
function cardText(card) { return `${card.rank}${suits[card.suit]}`; }
function boardText() { return state.board.length ? state.board.map(cardText).join(" · ") : "待选"; }
function handText() { return state.high === state.low ? `${state.high}${suits[state.highSuit]}${state.low}${suits[state.lowSuit]} 口袋对子` : `${state.high}${suits[state.highSuit]}${state.low}${suits[state.lowSuit]} ${state.suited === "s" ? "同花" : "杂色"}`; }
function isPremium() { return ["AA", "KK", "QQ", "JJ", "AKs", "AQs", "AKo"].includes(handKey()); }
function isBroadway() { return rankValues[state.high] >= 10 && rankValues[state.low] >= 9; }
function isPlayable() { return isPremium() || isBroadway() || (state.suited === "s" && rankValues[state.high] >= 8) || (state.high === state.low && rankValues[state.high] >= 5); }

function boardTexture() {
  const values = state.board.map((card) => rankValues[card.rank]);
  return {
    highCards: values.filter((value) => value >= 10).length,
    paired: new Set(values).size < values.length,
    madePair: values.includes(rankValues[state.high]) || values.includes(rankValues[state.low]),
    straighty: values.length >= 3 && Math.max(...values) - Math.min(...values) <= 5
  };
}

function buildDeck() { return availableRanks().flatMap((rank) => [0, 1, 2, 3].map((suit) => ({ rank, suit, value: rankValues[rank] }))); }
function drawRandom(deck) { return deck.splice(Math.floor(Math.random() * deck.length), 1)[0]; }
function removeCard(deck, card) {
  const index = deck.findIndex((candidate) => candidate.rank === card.rank && candidate.suit === card.suit);
  if (index >= 0) deck.splice(index, 1);
}
function drawKnownCard(deck, card) { const index = deck.findIndex((candidate) => candidate.rank === card.rank && candidate.suit === card.suit); return index >= 0 ? deck.splice(index, 1)[0] : null; }
function heroCards() {
  return [{ rank: state.high, suit: state.highSuit, value: rankValues[state.high] }, { rank: state.low, suit: state.lowSuit, value: rankValues[state.low] }];
}
function straightHigh(values) {
  const unique = [...new Set(values)].sort((left, right) => right - left);
  for (let index = 0; index <= unique.length - 5; index += 1) if (unique[index] - unique[index + 4] === 4) return unique[index];
  if (state.game === "shortdeck" && [14, 9, 8, 7, 6].every((value) => unique.includes(value))) return 9;
  if (state.game === "regular" && [14, 5, 4, 3, 2].every((value) => unique.includes(value))) return 5;
  return null;
}
function evaluateFive(cards) {
  const values = cards.map((card) => card.value).sort((left, right) => right - left);
  const groups = [...new Map(values.map((value) => [value, values.filter((item) => item === value).length])).entries()]
    .map(([value, count]) => ({ value, count })).sort((left, right) => right.count - left.count || right.value - left.value);
  const flush = cards.every((card) => card.suit === cards[0].suit);
  const straight = straightHigh(values);
  const flushRank = state.game === "shortdeck" ? 6 : 5;
  const fullHouseRank = state.game === "shortdeck" ? 5 : 6;
  if (flush && straight) return [8, straight];
  if (groups[0].count === 4) return [7, groups[0].value, groups[1].value];
  if (groups[0].count === 3 && groups[1].count === 2) return [fullHouseRank, groups[0].value, groups[1].value];
  if (flush) return [flushRank, ...values];
  if (straight) return [4, straight];
  if (groups[0].count === 3) return [3, groups[0].value, ...groups.slice(1).map((group) => group.value)];
  if (groups[0].count === 2 && groups[1].count === 2) return [2, Math.max(groups[0].value, groups[1].value), Math.min(groups[0].value, groups[1].value), groups[2].value];
  if (groups[0].count === 2) return [1, groups[0].value, ...groups.slice(1).map((group) => group.value)];
  return [0, ...values];
}
function compareScores(left, right) {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] || 0) - (right[index] || 0);
    if (difference) return difference;
  }
  return 0;
}
function evaluateBest(cards) {
  let best = null;
  for (let first = 0; first < 3; first += 1) for (let second = first + 1; second < 4; second += 1) for (let third = second + 1; third < 5; third += 1) for (let fourth = third + 1; fourth < 6; fourth += 1) for (let fifth = fourth + 1; fifth < 7; fifth += 1) {
    const score = evaluateFive([cards[first], cards[second], cards[third], cards[fourth], cards[fifth]]);
    if (!best || compareScores(score, best) > 0) best = score;
  }
  return best;
}
function estimateEquity() {
  const samples = state.game === "shortdeck" ? 800 : state.players >= 8 ? 550 : 750;
  const opponentCount = state.game === "shortdeck" ? 1 : state.players - 1;
  let equity = 0;
  for (let sample = 0; sample < samples; sample += 1) {
    const deck = buildDeck();
    const hero = heroCards();
    hero.forEach((card) => removeCard(deck, card));
    const board = state.board.map((card) => drawKnownCard(deck, card));
    if (board.includes(null)) continue;
    while (board.length < 5) board.push(drawRandom(deck));
    const heroScore = evaluateBest([...hero, ...board]);
    let tiedPlayers = 1;
    let heroIsBest = true;
    for (let opponent = 0; opponent < opponentCount; opponent += 1) {
      const opponentScore = evaluateBest([drawRandom(deck), drawRandom(deck), ...board]);
      const comparison = compareScores(opponentScore, heroScore);
      if (comparison > 0) { heroIsBest = false; break; }
      if (comparison === 0) tiedPlayers += 1;
    }
    if (heroIsBest) equity += 1 / tiedPlayers;
  }
  return { value: (equity / samples) * 100, samples, opponentCount };
}

function action(id, label, detail) { return { id, label, detail }; }

function currentStrategy() {
  const key = handKey();
  const texture = boardTexture();
  const headsUp = state.game === "shortdeck" || state.players <= 6;
  const facingBet = state.aggressor && state.aggressor !== state.position && Number(state.opponentBet) > 0;
  const opponentName = positionName(state.aggressor);
  const wager = Number(state.opponentBet);
  if (state.street === "preflop") {
    const late = ["CO", "BTN", "SB"].includes(state.position);
    const open = isPremium() || isPlayable() || (late && rankValues[state.high] >= 8);
    const frequency = isPremium() ? 100 : open ? (late ? 82 : 68) : 18;
    if (facingBet) {
      const defend = isPremium() || (isPlayable() && (late || state.suited === "s"));
      const best = isPremium() ? "reraise" : defend ? "call" : "fold";
      return { best, mix: defend && !isPremium() ? "fold" : "call", frequency: isPremium() ? 82 : defend ? 58 : 88, tag: "面对开池", title: `${positionName(state.position)} ${key} 策略`, summary: `面对${opponentName}开池至 $${wager}，${isPremium() ? "强牌以 3-bet 争取价值。" : defend ? "以跟注为主，控制底池并实现权益。" : "该手牌不宜在此尺度下继续。"}`, pot: `$${15 + wager}`, actions: [action("fold", "弃牌", "$0"), action("call", "跟注", `至 $${wager}`), action("reraise", "3-BET", `至 $${Math.max(wager * 3, 75)}`)] };
    }
    if (open) return { best: "raise", mix: frequency < 90 ? "fold" : null, frequency, tag: "翻前 / Preflop 范围", title: `${positionName(state.position)} ${key} 策略`, summary: `${key} 在 ${state.game === "shortdeck" ? "短牌单挑" : `${state.players} 人常规局`}中${late ? "处于后位" : "处于较早位置"}。以开池为主，建议开池至 $25。`, pot: "$15", actions: [action("fold", "弃牌", "$0"), action("raise", "开池", "$25"), action("limp", "跟入", "$10")] };
    return { best: "fold", mix: late && headsUp ? "raise" : null, frequency, tag: "翻前 / Preflop 边缘范围", title: `${positionName(state.position)} ${key} 策略`, summary: `${key} 的翻前可玩性偏低。${late && headsUp ? "在后位单挑可小频率尝试开池。" : "在该人数和位置下，优先保留筹码。"}`, pot: "$15", actions: [action("fold", "弃牌", "$0"), action("raise", "开池", "$25"), action("limp", "跟入", "$10")] };
  }
  const strong = isPremium() || texture.madePair;
  const pressure = texture.straighty || texture.highCards >= 2 || texture.paired;
  const frequency = strong ? (state.street === "river" ? 72 : 78) : pressure ? 38 : 56;
  const best = strong ? "bet" : pressure ? "check" : "bet";
  const mix = strong && state.street !== "river" ? "check" : (!strong && !pressure ? "check" : null);
  const size = state.street === "flop" ? "$20" : state.street === "turn" ? "$55" : "$110";
  const basePot = state.street === "flop" ? 50 : state.street === "turn" ? 90 : 200;
  const pot = `$${basePot + (facingBet ? wager : 0)}`;
  const board = boardText();
  if (facingBet) {
    const defend = strong || texture.madePair || (state.suited === "s" && !pressure);
    const best = strong ? "raise" : defend ? "call" : "fold";
    return { best, mix: defend && !strong ? "fold" : "call", frequency: strong ? 78 : defend ? 54 : 84, tag: "面对下注", title: `${streetMeta[state.street].label} 决策`, summary: `面对${opponentName}在 ${board} 的 $${wager} 下注，${strong ? "强牌可加注争取价值。" : defend ? "保留权益，以跟注为主。" : "权益不足，优先弃牌。"}`, pot, actions: [action("fold", "弃牌", "$0"), action("call", "跟注", `$${wager}`), action("raise", "加注", `$${Math.max(wager * 3, 30)}`)] };
  }
  const summary = strong ? `你的 ${key} 在 ${board} 上形成了可持续下注的牌力。用中等尺度建立价值并保护范围。` : pressure ? `${board} 是高张、连张或成对牌面。未击中时应更多过牌，保留权益并控制底池。` : `${board} 是相对干燥的牌面。你可用小尺度持续下注争取弃牌率，同时保留部分过牌。`;
  return { best, mix, frequency, tag: strong ? "价值线" : pressure ? "控池线" : "范围下注", title: `${streetMeta[state.street].label} 决策`, summary, pot, actions: [action("check", "过牌", "0%"), action("bet", "下注", size), action("allin", "全下", "$975")] };
}

function renderPositions() {
  const validPositions = positions();
  if (!validPositions.includes(state.position)) state.position = validPositions.includes("CO") ? "CO" : validPositions[0];
  const container = document.querySelector("#position-row");
  const seatLayout = tableSeats[validPositions.length];
  container.innerHTML = `<span class="table-center">$5 / $10<br><small>${state.game === "shortdeck" ? "短牌单挑" : `${state.players} 人常规局`}</small></span>${validPositions.map((position, index) => {
    const [x, y] = seatLayout[index];
    return `<button class="position ${position === state.position ? "active" : ""}" data-position="${position}" style="--seat-x:${x}%;--seat-y:${y}%" type="button">${positionName(position)}</button>`;
  }).join("")}`;
  container.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => { state.position = button.dataset.position; render(); }));
}

function renderBoard() {
  const { count } = streetMeta[state.street];
  document.querySelector("#board-cards").innerHTML = Array.from({ length: count }, (_, index) => state.board[index] ? `<span class="board-card ${state.board[index].suit === 1 || state.board[index].suit === 2 ? "red" : ""}">${cardText(state.board[index])}</span>` : `<span class="board-placeholder">?</span>`).join("");
  const suitPicker = document.querySelector("#board-suit-picker");
  suitPicker.classList.toggle("disabled", count === 0);
  suitPicker.innerHTML = suits.map((suit, index) => `<button class="board-suit ${index === state.boardSuit ? "active" : ""} ${index === 1 || index === 2 ? "red" : ""}" data-suit="${index}" type="button">${suit}</button>`).join("");
  suitPicker.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => { state.boardSuit = Number(button.dataset.suit); renderBoard(); }));
  const picker = document.querySelector("#rank-picker");
  picker.classList.toggle("disabled", count === 0);
  picker.innerHTML = availableRanks().map((rank) => {
    const selected = state.board.some((card) => card.rank === rank && card.suit === state.boardSuit);
    const unavailable = heroCards().some((card) => card.rank === rank && card.suit === state.boardSuit);
    return `<button class="rank-button ${selected ? "selected" : ""} ${unavailable ? "unavailable" : ""}" data-rank="${rank}" type="button" ${unavailable ? "disabled" : ""}>${rank}</button>`;
  }).join("");
  picker.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    if (count === 0) return;
    const rank = button.dataset.rank;
    const card = { rank, suit: state.boardSuit };
    const index = state.board.findIndex((item) => item.rank === card.rank && item.suit === card.suit);
    const duplicateHeroCard = heroCards().some((item) => item.rank === card.rank && item.suit === card.suit);
    if (index >= 0) state.board.splice(index, 1); else if (duplicateHeroCard) return; else if (state.board.length < count) state.board.push(card); else state.board[count - 1] = card;
    render();
  }));
}

function renderOpponentBet() {
  const options = positions().filter((position) => position !== state.position);
  if (!options.includes(state.aggressor)) { state.aggressor = ""; state.opponentBet = 0; }
  const select = document.querySelector("#aggressor");
  select.innerHTML = `<option value="">无人下注</option>${options.map((position) => `<option value="${position}">${positionName(position)}</option>`).join("")}`;
  select.value = state.aggressor;
  const input = document.querySelector("#opponent-bet");
  input.value = state.opponentBet;
  input.disabled = !state.aggressor;
  document.querySelector("#opponent-bet-label").textContent = state.street === "preflop" ? "对手开池额" : "对手下注额";
}

function selectAction(actionId, button, strategy) {
  const isGood = actionId === strategy.best || actionId === strategy.mix;
  document.querySelectorAll(".action").forEach((item) => item.classList.remove("selected", "good", "bad"));
  button.classList.add("selected", isGood ? "good" : "bad");
  const feedback = document.querySelector("#feedback");
  feedback.textContent = isGood ? `符合当前策略。${strategy.summary}` : `偏离主要策略。此处更倾向于“${strategy.actions.find((item) => item.id === strategy.best).label}”。`;
  feedback.className = `feedback ${isGood ? "good" : "bad"}`;
}

function renderStrategy() {
  const strategy = currentStrategy();
  document.querySelector("#strategy-title").textContent = strategy.title;
  document.querySelector("#strategy-tag").textContent = strategy.tag;
  document.querySelector("#strategy-summary").textContent = strategy.summary;
  document.querySelector("#frequency-bar").style.width = `${strategy.frequency}%`;
  document.querySelector("#frequency-value").textContent = `${strategy.frequency}%`;
  document.querySelector("#pot-label").textContent = `底池 ${strategy.pot || "$15"}`;
  const equity = estimateEquity();
  document.querySelector("#equity-value").textContent = `${equity.value.toFixed(1)}%`;
  document.querySelector("#equity-detail").textContent = `${equity.samples} 次模拟 · 对 ${equity.opponentCount} 名随机对手 · 已纳入已知手牌与公共牌花色`;
  const actions = document.querySelector("#actions");
  actions.innerHTML = "";
  strategy.actions.forEach((item) => {
    const button = document.createElement("button");
    button.className = "action";
    button.type = "button";
    button.innerHTML = `${item.label}<small>${item.detail}</small>`;
    button.addEventListener("click", () => selectAction(item.id, button, strategy));
    actions.append(button);
  });
  document.querySelector("#feedback").textContent = "选择行动以比较当前节点的策略。";
  document.querySelector("#feedback").className = "feedback";
  const opponentLine = state.aggressor && state.opponentBet > 0 ? `，面对${positionName(state.aggressor)}下注 $${state.opponentBet}` : "";
  document.querySelector("#line-summary").textContent = state.street === "preflop" ? `${positionName(state.position)} 持 ${handText()}，盲注 $5 / $10${opponentLine}。` : `${positionName(state.position)} 持 ${handText()}，公共牌 ${boardText()}${opponentLine}，进入 ${streetMeta[state.street].label}。`;
}

function render() {
  if (state.game === "shortdeck") state.players = 2;
  normalizeHand();
  renderHandPicker();
  document.querySelector("#hand-cards").innerHTML = heroCards().map((card) => `<span class="board-card ${card.suit === 1 || card.suit === 2 ? "red" : ""}">${cardText(card)}</span>`).join("");
  document.querySelector("#hand-name").textContent = handKey();
  document.querySelector("#hand-description").textContent = handText();
  document.querySelectorAll(".segment").forEach((button) => button.classList.toggle("active", button.dataset.game === state.game));
  const headsUp = state.game === "shortdeck";
  const tableOptions = document.querySelector("#table-options");
  tableOptions.hidden = headsUp;
  tableOptions.setAttribute("aria-hidden", String(headsUp));
  document.querySelectorAll(".table-option").forEach((button) => {
    button.disabled = headsUp;
    button.classList.toggle("active", Number(button.dataset.players) === state.players);
  });
  document.querySelector("#structure-note").textContent = headsUp ? "短牌 · 固定 2 人 · 36 张" : `${state.players} MAX · 52 张`;
  document.querySelector("#game-help").textContent = headsUp ? "短牌单挑固定为 2 人，使用 6 至 A 的 36 张牌；同花大于葫芦。有效筹码固定为 $1,000。" : `常规 ${state.players} 人局使用 52 张牌与标准同花顺规则。有效筹码固定为 $1,000。`;
  document.querySelectorAll(".street-tab").forEach((button) => button.classList.toggle("active", button.dataset.street === state.street));
  document.querySelector("#street-title").textContent = `${streetMeta[state.street].label} 决策`;
  document.querySelector("#board-instruction").textContent = state.street === "preflop" ? "选择位置并查看范围" : `选择 ${streetMeta[state.street].count} 张公共牌：先选花色，再点点数`;
  renderPositions();
  renderOpponentBet();
  renderBoard();
  renderStrategy();
}

document.querySelectorAll(".segment").forEach((button) => button.addEventListener("click", () => { state.game = button.dataset.game; state.players = state.game === "shortdeck" ? 2 : 6; state.board = []; state.street = "preflop"; render(); }));
document.querySelectorAll(".table-option").forEach((button) => button.addEventListener("click", () => { state.players = Number(button.dataset.players); render(); }));
document.querySelector("#aggressor").addEventListener("change", (event) => { state.aggressor = event.target.value; if (!state.aggressor) state.opponentBet = 0; else if (!state.opponentBet) state.opponentBet = state.street === "preflop" ? 25 : 20; render(); });
document.querySelector("#opponent-bet").addEventListener("change", (event) => { state.opponentBet = Math.max(0, Number(event.target.value) || 0); if (state.opponentBet && !state.aggressor) state.aggressor = positions().find((position) => position !== state.position) || ""; render(); });
document.querySelectorAll(".street-tab").forEach((button) => button.addEventListener("click", () => { state.street = button.dataset.street; state.board = state.board.slice(0, streetMeta[state.street].count); render(); }));
render();