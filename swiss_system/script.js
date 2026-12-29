const STORAGE_KEY = 'chess_hub_swiss_v1';
const THEME_KEY = 'chess_hub_theme_v1';

let state = {
    players: [],
    snapshots: [],
    currentRoundNum: 1,
    maxRounds: 0,
    selectedTimeControl: '5 min',
    scoring: { win: 1, draw: 0.5, loss: 0 },
    currentRoundMatches: [],
    currentRoundByeId: null,
    isTournamentOver: false
};

function esc(str) {
    const d = document.createElement('div');
    d.textContent = str ?? '';
    return d.innerHTML;
}

function getPlayer(id) {
    return state.players.find(p => p.id === id);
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
        'Ding Liren', 'Ian Nepomniachtchi', 'Alireza Firouzja'
    ].join('\n');
}

function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
}

function startTournament() {
    const raw = document.getElementById('player-names').value
        .split('\n').map(n => n.trim()).filter(Boolean);

    if (raw.length < 2) {
        alert('Please enter at least 2 players to begin.');
        return;
    }

    shuffleArray(raw);
    state = {
        players: raw.map((name, i) => ({
            id: `p_${i + 1}`,
            name,
            score: 0,
            wins: 0,
            opponents: [],
            receivedBye: false
        })),
        snapshots: [],
        currentRoundNum: 1,
        maxRounds: parseInt(document.getElementById('round-cap').value, 10) || 0,
        selectedTimeControl: document.getElementById('time-control').value,
        scoring: {
            win: parseFloat(document.getElementById('pts-win').value) || 0,
            draw: parseFloat(document.getElementById('pts-draw').value) || 0,
            loss: parseFloat(document.getElementById('pts-loss').value) || 0
        },
        currentRoundMatches: [],
        currentRoundByeId: null,
        isTournamentOver: false
    };

    makeSwissPairings();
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
    renderSwissDashboard();
}

function getBuchholz(player) {
    return player.opponents.reduce((sum, oppId) => {
        if (oppId === 'BYE') return sum;
        const opp = getPlayer(oppId);
        return sum + (opp ? opp.score : 0);
    }, 0);
}

function sortedStandings() {
    return [...state.players].sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const bBh = getBuchholz(b), aBh = getBuchholz(a);
        if (bBh !== aBh) return bBh - aBh;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return a.name.localeCompare(b.name);
    });
}

function makeSwissPairings() {
    const pool = sortedStandings();
    state.currentRoundMatches = [];
    state.currentRoundByeId = null;

    if (pool.length % 2 !== 0) {
        let byeIdx = pool.length - 1;
        for (let i = pool.length - 1; i >= 0; i--) {
            if (!pool[i].receivedBye) {
                byeIdx = i;
                break;
            }
        }
        state.currentRoundByeId = pool.splice(byeIdx, 1)[0].id;
    }

    while (pool.length > 0) {
        const p1 = pool.shift();
        let oppIdx = pool.findIndex(cand => !p1.opponents.includes(cand.id));
        if (oppIdx === -1) oppIdx = 0;
        const p2 = pool.splice(oppIdx, 1)[0];

        state.currentRoundMatches.push({
            p1: p1.id,
            p2: p2.id,
            leg1Result: '',
            leg2Result: ''
        });
    }
}

function renderSwissDashboard() {
    const capText = state.maxRounds > 0 ? `of ${state.maxRounds}` : '(Continuous)';
    document.getElementById('current-round-title').innerText = state.isTournamentOver
        ? '🏆 Final Standings Freeze-Frame'
        : `Round ${state.currentRoundNum} ${capText}`;
    document.getElementById('round-meta-badge').innerText =
        `${state.selectedTimeControl} • W:${state.scoring.win} / D:${state.scoring.draw} / L:${state.scoring.loss}`;

    document.getElementById('undo-round-btn').classList.toggle('hidden', state.snapshots.length === 0 || state.isTournamentOver);
    document.getElementById('manual-stop-btn').classList.toggle('hidden', state.isTournamentOver);

    const tbody = document.getElementById('standings-body');
    tbody.innerHTML = '';
    sortedStandings().forEach((p, idx) => {
        const tr = document.createElement('tr');
        if (idx === 0 && state.currentRoundNum > 1) tr.className = 'leader-row';
        const logs = p.opponents.length
            ? p.opponents.map(id => (id === 'BYE' ? 'BYE' : esc(getPlayer(id)?.name || '?'))).join(', ')
            : 'None';
        tr.innerHTML = `
            <td style="font-weight:700;">${idx + 1}</td>
            <td style="font-weight:600;">${esc(p.name)}</td>
            <td style="font-weight:700; color:var(--primary-color);">${p.score} pts</td>
            <td>${getBuchholz(p)}</td>
            <td>${p.wins}</td>
            <td style="font-size:0.8rem; color:var(--text-muted);">${logs}</td>
        `;
        tbody.appendChild(tr);
    });

    const container = document.getElementById('swiss-pairings-container');
    container.innerHTML = '';

    state.currentRoundMatches.forEach((m, mIdx) => {
        const p1 = getPlayer(m.p1), p2 = getPlayer(m.p2);
        const done = Boolean(m.leg1Result && m.leg2Result);
        const box = document.createElement('div');
        box.className = `matchup-box ${done ? 'completed' : ''}`;
        box.innerHTML = `
            <div class="matchup-header">
                <span>Board ${mIdx + 1} (${esc(state.selectedTimeControl)})</span>
                <span>${done ? '✓ Complete' : 'Live'}</span>
            </div>
            <div class="leg-row">
                <div class="player-white"><span>${esc(p1.name)}</span><span class="piece-chip piece-white">♔</span></div>
                <select class="score-selector tabular" ${state.isTournamentOver ? 'disabled' : ''} onchange="updateLegResult(${mIdx}, 1, this.value)">
                    <option value="" ${m.leg1Result === '' ? 'selected' : ''}>vs</option>
                    <option value="1-0" ${m.leg1Result === '1-0' ? 'selected' : ''}>1-0</option>
                    <option value="0.5-0.5" ${m.leg1Result === '0.5-0.5' ? 'selected' : ''}>½-½</option>
                    <option value="0-1" ${m.leg1Result === '0-1' ? 'selected' : ''}>0-1</option>
                </select>
                <div class="player-black"><span class="piece-chip piece-black">♚</span><span>${esc(p2.name)}</span></div>
            </div>
            <div class="leg-row">
                <div class="player-white"><span>${esc(p2.name)}</span><span class="piece-chip piece-white">♔</span></div>
                <select class="score-selector tabular" ${state.isTournamentOver ? 'disabled' : ''} onchange="updateLegResult(${mIdx}, 2, this.value)">
                    <option value="" ${m.leg2Result === '' ? 'selected' : ''}>vs</option>
                    <option value="1-0" ${m.leg2Result === '1-0' ? 'selected' : ''}>1-0</option>
                    <option value="0.5-0.5" ${m.leg2Result === '0.5-0.5' ? 'selected' : ''}>½-½</option>
                    <option value="0-1" ${m.leg2Result === '0-1' ? 'selected' : ''}>0-1</option>
                </select>
                <div class="player-black"><span class="piece-chip piece-black">♚</span><span>${esc(p1.name)}</span></div>
            </div>
        `;
        container.appendChild(box);
    });

    if (state.currentRoundByeId) {
        const bp = getPlayer(state.currentRoundByeId);
        const byeCard = document.createElement('div');
        byeCard.className = 'bye-card';
        byeCard.innerHTML = `<span>⏩ <strong>${esc(bp.name)}</strong> has a bye this round.</span><span class="bye-badge">+${state.scoring.win} pt</span>`;
        container.appendChild(byeCard);
    }

    const champEl = document.getElementById('champion-container');
    champEl.innerHTML = '';
    if (state.isTournamentOver) {
        const top = sortedStandings()[0];
        champEl.innerHTML = `
            <div class="champion-banner">
                <h2>🏆 Tournament Locked 🏆</h2>
                <p style="font-size:1.3rem; font-weight:700;">Grand Champion: ${esc(top.name)} (${top.score} pts)</p>
                <p style="font-size:0.9rem; color:var(--text-muted); margin-top:4px;">Buchholz: ${getBuchholz(top)} • Wins: ${top.wins}</p>
                <button class="btn btn-secondary" onclick="clearSavedData()" style="margin-top:14px;">Setup New Event</button>
            </div>
        `;
        document.getElementById('next-round-action').classList.add('hidden');
    } else {
        const allDone = state.currentRoundMatches.every(m => m.leg1Result && m.leg2Result);
        const actionEl = document.getElementById('next-round-action');
        actionEl.classList.toggle('hidden', !allDone);
        document.getElementById('advance-btn').innerText =
            (state.maxRounds > 0 && state.currentRoundNum >= state.maxRounds)
                ? 'Finish Final Round & Crown Winner'
                : 'Advance & Pair Next Round';
    }
}

function updateLegResult(mIdx, legNum, value) {
    const m = state.currentRoundMatches[mIdx];
    if (legNum === 1) m.leg1Result = value;
    if (legNum === 2) m.leg2Result = value;
    saveState();
    renderSwissDashboard();
}

function generateNextSwissRound() {
    // Save snapshot for Undo Last Round
    state.snapshots.push(JSON.stringify({
        players: state.players,
        currentRoundNum: state.currentRoundNum,
        currentRoundMatches: state.currentRoundMatches,
        currentRoundByeId: state.currentRoundByeId
    }));

    const { win, draw, loss } = state.scoring;

    state.currentRoundMatches.forEach(m => {
        const p1 = getPlayer(m.p1), p2 = getPlayer(m.p2);
        let p1Leg = 0, p2Leg = 0;

        if (m.leg1Result === '1-0') p1Leg += 1;
        if (m.leg1Result === '0.5-0.5') { p1Leg += 0.5; p2Leg += 0.5; }
        if (m.leg1Result === '0-1') p2Leg += 1;

        if (m.leg2Result === '1-0') p2Leg += 1;
        if (m.leg2Result === '0.5-0.5') { p1Leg += 0.5; p2Leg += 0.5; }
        if (m.leg2Result === '0-1') p1Leg += 1;

        if (p1Leg > p2Leg) {
            p1.score += win; p1.wins += 1;
            p2.score += loss;
        } else if (p2Leg > p1Leg) {
            p2.score += win; p2.wins += 1;
            p1.score += loss;
        } else {
            p1.score += draw;
            p2.score += draw;
        }

        p1.opponents.push(p2.id);
        p2.opponents.push(p1.id);
    });

    if (state.currentRoundByeId) {
        const bp = getPlayer(state.currentRoundByeId);
        if (bp) {
            bp.score += win;
            bp.receivedBye = true;
            bp.opponents.push('BYE');
        }
    }

    if (state.maxRounds > 0 && state.currentRoundNum >= state.maxRounds) {
        state.isTournamentOver = true;
    } else {
        state.currentRoundNum++;
        makeSwissPairings();
    }

    saveState();
    renderSwissDashboard();
}

function undoLastRound() {
    if (state.snapshots.length === 0) return;
    const prev = JSON.parse(state.snapshots.pop());
    state.players = prev.players;
    state.currentRoundNum = prev.currentRoundNum;
    state.currentRoundMatches = prev.currentRoundMatches;
    state.currentRoundByeId = prev.currentRoundByeId;
    state.isTournamentOver = false;
    saveState();
    renderSwissDashboard();
}

function finalizeTournament() {
    state.isTournamentOver = true;
    saveState();
    renderSwissDashboard();
}

applyTheme(localStorage.getItem(THEME_KEY) || 'light');
if (localStorage.getItem(STORAGE_KEY)) {
    document.getElementById('resume-banner').classList.remove('hidden');
}