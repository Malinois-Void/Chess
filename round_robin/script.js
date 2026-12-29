const STORAGE_KEY = 'chess_hub_rr_v1';
const THEME_KEY = 'chess_hub_theme_v1';

let state = {
    players: [],
    roundsData: [],
    selectedTimeControl: '5 min each (Blitz)',
    format: 'single',
    scoring: { win: 1, draw: 0.5, loss: 0 }
};

function esc(str) {
    const d = document.createElement('div');
    d.textContent = str ?? '';
    return d.innerHTML;
}

function pName(id) {
    const p = state.players.find(x => x.id === id);
    return p ? p.name : 'Unknown';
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
        'Magnus Carlsen', 'Hikaru Nakamura', 'Fabiano Caruana', 'Ding Liren', 'Alireza Firouzja'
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
        alert('Please enter at least 2 players to run a round robin tournament.');
        return;
    }

    const players = raw.map((name, i) => ({ id: `p_${i + 1}`, name }));
    if (document.getElementById('seeding-mode').value === 'shuffle') shuffleArray(players);

    state = {
        players,
        roundsData: [],
        selectedTimeControl: document.getElementById('time-control').value,
        format: document.getElementById('rr-format').value,
        scoring: {
            win: parseFloat(document.getElementById('pts-win').value) || 0,
            draw: parseFloat(document.getElementById('pts-draw').value) || 0,
            loss: parseFloat(document.getElementById('pts-loss').value) || 0
        }
    };

    generateSchedule();
    saveState();
    showDashboard();
}

function generateSchedule() {
    const list = state.players.map(p => p.id);
    if (list.length % 2 !== 0) list.push('BYE');

    const n = list.length;
    const half = n / 2;
    const firstLeg = [];

    for (let round = 0; round < n - 1; round++) {
        const matches = [];
        const byes = [];

        for (let i = 0; i < half; i++) {
            const p1 = list[i];
            const p2 = list[n - 1 - i];
            if (p1 === 'BYE') byes.push(p2);
            else if (p2 === 'BYE') byes.push(p1);
            else {
                matches.push(round % 2 === 0
                    ? { white: p1, black: p2, result: '' }
                    : { white: p2, black: p1, result: '' });
            }
        }
        firstLeg.push({ roundNumber: round + 1, matches, byes });
        list.splice(1, 0, list.pop());
    }

    state.roundsData = [...firstLeg];

    if (state.format === 'double') {
        const offset = firstLeg.length;
        firstLeg.forEach((r, idx) => {
            state.roundsData.push({
                roundNumber: offset + idx + 1,
                matches: r.matches.map(m => ({ white: m.black, black: m.white, result: '' })),
                byes: [...r.byes]
            });
        });
    }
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
    document.getElementById('display-time-control').innerText = `⏱ ${state.selectedTimeControl}`;
    document.getElementById('scoring-badge').innerText = `W:${state.scoring.win} / D:${state.scoring.draw} / L:${state.scoring.loss}`;
    calculateAndRenderStandings();
    renderRounds();
}

function updateMatchResult(rIdx, mIdx, val) {
    state.roundsData[rIdx].matches[mIdx].result = val;
    saveState();
    calculateAndRenderStandings();
}

function renderRounds() {
    const container = document.getElementById('rounds-container');
    container.innerHTML = '';

    state.roundsData.forEach((round, rIdx) => {
        const div = document.createElement('div');
        div.className = 'round-container';
        div.innerHTML = `<div class="round-header">Round ${round.roundNumber}</div>`;

        round.matches.forEach((match, mIdx) => {
            const row = document.createElement('div');
            row.className = 'match-row';
            row.innerHTML = `
                <div class="player-home">
                    <span>${esc(pName(match.white))}</span>
                    <span class="piece-chip piece-white">♔</span>
                </div>
                <select class="score-selector tabular" onchange="updateMatchResult(${rIdx}, ${mIdx}, this.value)">
                    <option value="" ${match.result === '' ? 'selected' : ''}>vs</option>
                    <option value="1-0" ${match.result === '1-0' ? 'selected' : ''}>1 - 0</option>
                    <option value="0.5-0.5" ${match.result === '0.5-0.5' ? 'selected' : ''}>½ - ½</option>
                    <option value="0-1" ${match.result === '0-1' ? 'selected' : ''}>0 - 1</option>
                </select>
                <div class="player-away">
                    <span class="piece-chip piece-black">♚</span>
                    <span>${esc(pName(match.black))}</span>
                </div>
            `;
            div.appendChild(row);
        });

        round.byes.forEach(byeId => {
            const b = document.createElement('div');
            b.className = 'bye-row';
            b.textContent = `BYE (Rest): ${pName(byeId)}`;
            div.appendChild(b);
        });

        container.appendChild(div);
    });
}

function calculateAndRenderStandings() {
    const stats = {};
    state.players.forEach(p => {
        stats[p.id] = {
            id: p.id, name: p.name, played: 0, won: 0, drawn: 0, lost: 0, points: 0,
            h2hPts: {}, cells: {}
        };
    });

    const { win, draw, loss } = state.scoring;

    state.roundsData.forEach(round => {
        round.matches.forEach(m => {
            if (!m.result) return;
            const w = stats[m.white], b = stats[m.black];
            w.played++; b.played++;
            w.cells[b.id] = w.cells[b.id] || [];
            b.cells[w.id] = b.cells[w.id] || [];
            w.h2hPts[b.id] = w.h2hPts[b.id] || 0;
            b.h2hPts[w.id] = b.h2hPts[w.id] || 0;

            if (m.result === '1-0') {
                w.won++; w.points += win; w.h2hPts[b.id] += win; w.cells[b.id].push('1');
                b.lost++; b.points += loss; b.h2hPts[w.id] += loss; b.cells[w.id].push('0');
            } else if (m.result === '0-1') {
                w.lost++; w.points += loss; w.h2hPts[b.id] += loss; w.cells[b.id].push('0');
                b.won++; b.points += win; b.h2hPts[w.id] += win; b.cells[w.id].push('1');
            } else if (m.result === '0.5-0.5') {
                w.drawn++; w.points += draw; w.h2hPts[b.id] += draw; w.cells[b.id].push('½');
                b.drawn++; b.points += draw; b.h2hPts[w.id] += draw; b.cells[w.id].push('½');
            }
        });
    });

    const sorted = Object.values(stats).sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        // Head-to-head tiebreaker
        const aVsB = a.h2hPts[b.id] || 0;
        const bVsA = b.h2hPts[a.id] || 0;
        if (bVsA !== aVsB) return bVsA - aVsB;
        if (b.won !== a.won) return b.won - a.won;
        return a.name.localeCompare(b.name);
    });

    const thead = document.getElementById('standings-head');
    let hRow = `<tr>
        <th class="text-center">#</th>
        <th>Player</th>`;
    sorted.forEach((p, idx) => {
        hRow += `<th class="text-center" title="${esc(p.name)}">${idx + 1}</th>`;
    });
    hRow += `<th class="text-center">P</th><th class="text-center">W</th><th class="text-center">D</th><th class="text-center">L</th><th class="text-center">Pts</th></tr>`;
    thead.innerHTML = hRow;

    const tbody = document.getElementById('standings-body');
    tbody.innerHTML = '';
    sorted.forEach((rowP, rIdx) => {
        const tr = document.createElement('tr');
        if (rIdx === 0 && rowP.played > 0) tr.className = 'leader-row';

        let html = `<td class="text-center font-bold">${rIdx + 1}</td><td class="font-bold">${esc(rowP.name)}</td>`;
        sorted.forEach((colP, cIdx) => {
            if (rIdx === cIdx) {
                html += `<td class="cross-diagonal"></td>`;
            } else {
                const res = (rowP.cells[colP.id] || []).join(' / ');
                html += `<td class="text-center match-cell">${res}</td>`;
            }
        });
        html += `
            <td class="text-center">${rowP.played}</td>
            <td class="text-center">${rowP.won}</td>
            <td class="text-center">${rowP.drawn}</td>
            <td class="text-center">${rowP.lost}</td>
            <td class="text-center font-bold" style="color:var(--primary-color);">${rowP.points}</td>
        `;
        tr.innerHTML = html;
        tbody.appendChild(tr);
    });
}

applyTheme(localStorage.getItem(THEME_KEY) || 'light');
if (localStorage.getItem(STORAGE_KEY)) {
    document.getElementById('resume-banner').classList.remove('hidden');
}