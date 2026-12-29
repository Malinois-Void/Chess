const STORAGE_KEY = 'chess_hub_knockout_v1';
const THEME_KEY = 'chess_hub_theme_v1';

let state = {
    tournamentRounds: [],
    currentRoundIndex: 0,
    selectedTimeControl: '5 min',
    selectedArmageddonControl: '5 min each',
    includeThirdPlace: true,
    championId: null,
    thirdPlaceId: null,
    playersById: {}
};

function esc(str) {
    const d = document.createElement('div');
    d.textContent = str ?? '';
    return d.innerHTML;
}

function pName(id) {
    return id && state.playersById[id] ? state.playersById[id] : 'TBD';
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.innerText = theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
}

function toggleTheme() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function clearSavedData(reload = true) {
    localStorage.removeItem(STORAGE_KEY);
    if (reload) location.reload();
    else document.getElementById('resume-banner').classList.add('hidden');
}

function loadSamplePlayers() {
    document.getElementById('player-names').value = [
        'Magnus Carlsen', 'Hikaru Nakamura', 'Fabiano Caruana',
        'Ding Liren', 'Gukesh D', 'Arjun Erigaisi'
    ].join('\n');
}

function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
}

function getRoundLabel(poolSize) {
    if (poolSize === 2) return 'Grand Finals';
    if (poolSize === 4) return 'Semifinals';
    if (poolSize === 8) return 'Quarterfinals';
    return `Round of ${poolSize}`;
}

function buildRound(playerIds) {
    const total = playerIds.length;
    const isPow2 = (total & (total - 1)) === 0;
    let matches = [];
    let byes = [];

    if (!isPow2 && total > 2) {
        let nextLower = 1;
        while (nextLower * 2 < total) nextLower *= 2;
        const numMatches = total - nextLower;
        const numByes = nextLower - numMatches;
        byes = playerIds.slice(0, numByes);
        const pool = playerIds.slice(numByes);
        for (let i = 0; i < pool.length; i += 2) {
            matches.push({ p1: pool[i], p2: pool[i + 1], leg1Result: '', leg2Result: '', tieWinner: '', winner: '', isThirdPlace: false });
        }
    } else {
        for (let i = 0; i < total; i += 2) {
            if (playerIds[i + 1]) {
                matches.push({ p1: playerIds[i], p2: playerIds[i + 1], leg1Result: '', leg2Result: '', tieWinner: '', winner: '', isThirdPlace: false });
            } else {
                byes.push(playerIds[i]);
            }
        }
    }

    return { name: getRoundLabel(total), matches, byes };
}

function startTournament() {
    const raw = document.getElementById('player-names').value
        .split('\n').map(n => n.trim()).filter(Boolean);

    if (raw.length < 2) {
        alert('Please enter at least 2 players to start a bracket.');
        return;
    }

    const playersById = {};
    const ids = raw.map((name, idx) => {
        const id = `p_${idx + 1}`;
        playersById[id] = name;
        return id;
    });

    if (document.getElementById('seeding-mode').value === 'shuffle') {
        shuffleArray(ids);
    }

    state = {
        tournamentRounds: [buildRound(ids)],
        currentRoundIndex: 0,
        selectedTimeControl: document.getElementById('time-control').value,
        selectedArmageddonControl: document.getElementById('armageddon-time').value,
        includeThirdPlace: document.getElementById('third-place-toggle').checked,
        championId: null,
        thirdPlaceId: null,
        playersById
    };

    saveState();
    showDashboard();
}

function resumeTournament() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    state = JSON.parse(saved);
    showDashboard();
}

function showDashboard() {
    document.getElementById('resume-banner').classList.add('hidden');
    document.getElementById('setup-container').classList.add('hidden');
    document.getElementById('tournament-dashboard').classList.remove('hidden');
    document.getElementById('meta-badge').innerText = `${state.selectedTimeControl} • Armageddon: ${state.selectedArmageddonControl}`;
    renderBracketTree();
    renderChampion();
    checkRoundCompletion();
}

function calculateP1Aggregate(match) {
    let pts = 0;
    if (match.leg1Result === '1-0') pts += 1;
    if (match.leg1Result === '0.5-0.5') pts += 0.5;
    if (match.leg2Result === '0-1') pts += 1;
    if (match.leg2Result === '0.5-0.5') pts += 0.5;
    return pts;
}

function isTiebreakerRequired(match) {
    if (!match.leg1Result || !match.leg2Result) return false;
    return calculateP1Aggregate(match) === 1.0;
}

function evaluateMatchWinner(match) {
    if (!match.leg1Result || !match.leg2Result) {
        match.winner = '';
        match.tieWinner = '';
        return;
    }
    const p1Total = calculateP1Aggregate(match);
    if (p1Total > 1.0) {
        match.winner = match.p1;
        match.tieWinner = '';
    } else if (p1Total < 1.0) {
        match.winner = match.p2;
        match.tieWinner = '';
    } else {
        match.winner = match.tieWinner || '';
    }
}

function updateLegResult(rIdx, mIdx, legNum, value) {
    const match = state.tournamentRounds[rIdx].matches[mIdx];
    if (legNum === 1) match.leg1Result = value;
    if (legNum === 2) match.leg2Result = value;
    evaluateMatchWinner(match);
    saveState();
    renderBracketTree();
    checkRoundCompletion();
}

function updateTieBreak(rIdx, mIdx, value) {
    const match = state.tournamentRounds[rIdx].matches[mIdx];
    match.tieWinner = value;
    match.winner = value;
    saveState();
    renderBracketTree();
    checkRoundCompletion();
}

function renderBracketTree() {
    const container = document.getElementById('bracket-tree-container');
    container.innerHTML = '';

    state.tournamentRounds.forEach((round, rIdx) => {
        const col = document.createElement('div');
        const isActive = rIdx === state.currentRoundIndex && !state.championId;
        const isCompleted = rIdx < state.currentRoundIndex || Boolean(state.championId);
        col.className = `round-column ${isActive ? 'active-round' : ''} ${isCompleted ? 'completed-round' : ''}`;

        const header = document.createElement('div');
        header.className = 'round-column-header';
        header.textContent = round.name;
        col.appendChild(header);

        round.matches.forEach((match, mIdx) => {
            const box = document.createElement('div');
            box.className = `matchup-box ${match.winner ? 'completed' : ''} ${match.isThirdPlace ? 'third-place' : ''} ${!isActive ? 'disabled-box' : ''}`;

            const mHeader = document.createElement('div');
            mHeader.className = 'matchup-header';
            const label = match.isThirdPlace ? '🥉 3rd-Place Match' : `Match ${mIdx + 1} (${state.selectedTimeControl})`;
            mHeader.innerHTML = `<span>${esc(label)}</span><span>${match.winner ? '✓ Done' : 'Live'}</span>`;
            box.appendChild(mHeader);

            const makeLeg = (legNum, whiteId, blackId, result) => {
                const row = document.createElement('div');
                row.className = 'leg-row';
                row.innerHTML = `
                    <div class="player-white ${match.winner === whiteId ? 'won-player' : ''}">
                        <span class="player-name">${esc(pName(whiteId))}</span>
                        <span class="piece-chip piece-white" title="White">♔</span>
                    </div>
                    <select class="score-selector tabular" ${!isActive ? 'disabled' : ''} onchange="updateLegResult(${rIdx}, ${mIdx}, ${legNum}, this.value)">
                        <option value="" ${result === '' ? 'selected' : ''}>vs</option>
                        <option value="1-0" ${result === '1-0' ? 'selected' : ''}>1-0</option>
                        <option value="0.5-0.5" ${result === '0.5-0.5' ? 'selected' : ''}>½-½</option>
                        <option value="0-1" ${result === '0-1' ? 'selected' : ''}>0-1</option>
                    </select>
                    <div class="player-black ${match.winner === blackId ? 'won-player' : ''}">
                        <span class="piece-chip piece-black" title="Black">♚</span>
                        <span class="player-name">${esc(pName(blackId))}</span>
                    </div>
                `;
                return row;
            };

            box.appendChild(makeLeg(1, match.p1, match.p2, match.leg1Result));
            box.appendChild(makeLeg(2, match.p2, match.p1, match.leg2Result));

            if (isTiebreakerRequired(match)) {
                const tieRow = document.createElement('div');
                tieRow.className = 'tiebreaker-row';
                tieRow.innerHTML = `
                    <span style="font-size:0.72rem; font-weight:700; color:var(--tiebreaker-color); text-transform:uppercase; text-align:center;">
                        💥 Armageddon (${esc(state.selectedArmageddonControl)})
                    </span>
                    <select class="score-selector" style="width:100%; border-color:var(--accent-gold);" ${!isActive ? 'disabled' : ''} onchange="updateTieBreak(${rIdx}, ${mIdx}, this.value)">
                        <option value="" ${match.tieWinner === '' ? 'selected' : ''}>Select Winner</option>
                        <option value="${match.p1}" ${match.tieWinner === match.p1 ? 'selected' : ''}>${esc(pName(match.p1))}</option>
                        <option value="${match.p2}" ${match.tieWinner === match.p2 ? 'selected' : ''}>${esc(pName(match.p2))}</option>
                    </select>
                `;
                box.appendChild(tieRow);
            }

            col.appendChild(box);
        });

        round.byes.forEach(byeId => {
            const byeDiv = document.createElement('div');
            byeDiv.className = 'bye-card';
            byeDiv.innerHTML = `<span>⏩ <strong>${esc(pName(byeId))}</strong></span><span class="bye-badge">BYE</span>`;
            col.appendChild(byeDiv);
        });

        container.appendChild(col);
    });
}

function checkRoundCompletion() {
    const actionEl = document.getElementById('next-round-action');
    const advanceBtn = document.getElementById('advance-btn');
    if (state.championId) {
        actionEl.classList.add('hidden');
        return;
    }

    const cur = state.tournamentRounds[state.currentRoundIndex];
    const done = cur.matches.every(m => Boolean(m.winner));
    if (!done) {
        actionEl.classList.add('hidden');
        return;
    }

    actionEl.classList.remove('hidden');
    const winnersCount = cur.matches.filter(m => !m.isThirdPlace).length + cur.byes.length;
    advanceBtn.innerText = winnersCount === 1
        ? 'Complete Tournament & Crown Champion'
        : 'Advance Winners to Next Round';
}

function advanceToNextRound() {
    const cur = state.tournamentRounds[state.currentRoundIndex];
    const mainMatches = cur.matches.filter(m => !m.isThirdPlace);
    const thirdMatch = cur.matches.find(m => m.isThirdPlace);

    const winners = mainMatches.map(m => m.winner);
    const losers = mainMatches.map(m => (m.winner === m.p1 ? m.p2 : m.p1));
    const advancing = [...winners, ...cur.byes];

    if (advancing.length === 1) {
        state.championId = advancing[0];
        if (thirdMatch && thirdMatch.winner) state.thirdPlaceId = thirdMatch.winner;
        saveState();
        renderBracketTree();
        renderChampion();
        checkRoundCompletion();
        return;
    }

    const nextRound = buildRound(advancing);
    if (state.includeThirdPlace && advancing.length === 2 && losers.length === 2) {
        nextRound.matches.push({
            p1: losers[0],
            p2: losers[1],
            leg1Result: '',
            leg2Result: '',
            tieWinner: '',
            winner: '',
            isThirdPlace: true
        });
    }

    state.tournamentRounds.push(nextRound);
    state.currentRoundIndex++;
    saveState();
    renderBracketTree();
    checkRoundCompletion();
}

function renderChampion() {
    const el = document.getElementById('champion-container');
    el.innerHTML = '';
    if (!state.championId) return;

    const thirdLine = state.thirdPlaceId
        ? `<p style="margin-top:6px; font-weight:600;">🥉 3rd Place: ${esc(pName(state.thirdPlaceId))}</p>`
        : '';

    el.innerHTML = `
        <div class="champion-banner">
            <h2>🏆 Tournament Completed! 🏆</h2>
            <p style="font-size:1.3rem; font-weight:700;">Grand Champion: ${esc(pName(state.championId))}</p>
            ${thirdLine}
            <button class="btn btn-secondary" onclick="clearSavedData()" style="margin-top:14px;">Start New Bracket</button>
        </div>
    `;
}

// Init
applyTheme(localStorage.getItem(THEME_KEY) || 'light');
if (localStorage.getItem(STORAGE_KEY)) {
    document.getElementById('resume-banner').classList.remove('hidden');
}