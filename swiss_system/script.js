// Swiss Tournament State variables
let players = []; 
let roundsHistory = []; 
let currentRoundNum = 1;
let selectedTimeControl = "5 min";
let currentRoundMatches = [];
let currentRoundBye = null;
let isTournamentOver = false;

function startTournament() {
    const textInput = document.getElementById('player-names').value;
    let rawNames = textInput.split('\n').map(n => n.trim()).filter(n => n.length > 0);

    if (rawNames.length < 2) {
        alert('Please enter at least 2 players to begin.');
        return;
    }

    selectedTimeControl = document.getElementById('time-control').value;

    shuffleArray(rawNames);
    players = rawNames.map(name => ({
        name: name,
        score: 0,
        history: [],
        receivedBye: false
    }));

    roundsHistory = [];
    currentRoundNum = 1;
    isTournamentOver = false;

    document.getElementById('setup-container').classList.add('hidden');
    document.getElementById('tournament-dashboard').classList.remove('hidden');
    document.getElementById('manual-stop-btn').classList.remove('hidden');

    makeSwissPairings();
}

function makeSwissPairings() {
    players.sort((a, b) => b.score - a.score);

    let localPool = [...players];
    currentRoundMatches = [];
    currentRoundBye = null;

    if (localPool.length % 2 !== 0) {
        for (let i = localPool.length - 1; i >= 0; i--) {
            if (!localPool[i].receivedBye) {
                currentRoundBye = localPool[i];
                localPool.splice(i, 1);
                break;
            }
        }
        if (!currentRoundBye) {
            currentRoundBye = localPool.pop();
        }
    }

    while (localPool.length > 0) {
        let p1 = localPool.shift();
        let pairedIndex = -1;

        for (let i = 0; i < localPool.length; i++) {
            if (!p1.history.includes(localPool[i].name)) {
                pairedIndex = i;
                break;
            }
        }

        // Fallback layout protection if everyone has already played each other
        if (pairedIndex === -1) {
            pairedIndex = 0;
        }

        let p2 = localPool.splice(pairedIndex, 1)[0];

        currentRoundMatches.push({
            p1: p1.name,
            p2: p2.name,
            leg1Result: "",
            leg2Result: ""
        });
    }

    renderSwissDashboard();
}

function renderSwissDashboard() {
    if (!isTournamentOver) {
        document.getElementById('current-round-title').innerText = `Round ${currentRoundNum} Pairings (Continuous Mode)`;
    }

    let displayStandings = [...players].sort((a, b) => b.score - a.score);
    const tbody = document.getElementById('standings-body');
    tbody.innerHTML = '';
    displayStandings.forEach((p, idx) => {
        const row = document.createElement('tr');
        row.style.borderBottom = "1px solid var(--border-color)";
        row.innerHTML = `
            <td style="padding: 8px 10px; font-weight: bold;">${idx + 1}</td>
            <td style="padding: 8px 10px;">${p.name}</td>
            <td style="padding: 8px 10px; color: var(--primary-color); font-weight: bold;">${p.score} pts</td>
            <td style="padding: 8px 10px; color: #666; font-size: 0.8rem;">${p.history.length > 0 ? p.history.join(', ') : 'None'}</td>
        `;
        tbody.appendChild(row);
    });

    const container = document.getElementById('swiss-pairings-container');
    container.innerHTML = '';

    currentRoundMatches.forEach((match, mIdx) => {
        const box = document.createElement('div');
        box.className = 'matchup-box';
        const roundFinished = match.leg1Result && match.leg2Result;
        if (roundFinished) box.classList.add('completed');

        const header = document.createElement('div');
        header.className = 'matchup-header';
        header.innerHTML = `<span>Board ${mIdx + 1} (${selectedTimeControl})</span> <span>${roundFinished ? '✓ Complete' : 'Live'}</span>`;
        box.appendChild(header);

        // Leg 1 Layout DOM elements
        const leg1 = document.createElement('div');
        leg1.className = 'leg-row';
        leg1.innerHTML = `
            <div class="player-white"><span class="leg-label">W</span>${match.p1}</div>
            <div>
                <select class="score-selector" ${isTournamentOver ? 'disabled' : ''} onchange="updateLegResult(${mIdx}, 1, this.value)">
                    <option value="" ${match.leg1Result === '' ? 'selected' : ''}>vs</option>
                    <option value="1-0" ${match.leg1Result === '1-0' ? 'selected' : ''}>1-0</option>
                    <option value="0.5-0.5" ${match.leg1Result === '0.5-0.5' ? 'selected' : ''}>½-½</option>
                    <option value="0-1" ${match.leg1Result === '0-1' ? 'selected' : ''}>0-1</option>
                </select>
            </div>
            <div class="player-black">${match.p2}<span class="leg-label" style="margin-left:10px; margin-right:0;">B</span></div>
        `;
        box.appendChild(leg1);

        // Leg 2 Layout DOM elements
        const leg2 = document.createElement('div');
        leg2.className = 'leg-row';
        leg2.innerHTML = `
            <div class="player-white"><span class="leg-label">W</span>${match.p2}</div>
            <div>
                <select class="score-selector" ${isTournamentOver ? 'disabled' : ''} onchange="updateLegResult(${mIdx}, 2, this.value)">
                    <option value="" ${match.leg2Result === '' ? 'selected' : ''}>vs</option>
                    <option value="1-0" ${match.leg2Result === '1-0' ? 'selected' : ''}>1-0</option>
                    <option value="0.5-0.5" ${match.leg2Result === '0.5-0.5' ? 'selected' : ''}>½-½</option>
                    <option value="0-1" ${match.leg2Result === '0-1' ? 'selected' : ''}>0-1</option>
                </select>
            </div>
            <div class="player-black">${match.p1}<span class="leg-label" style="margin-left:10px; margin-right:0;">B</span></div>
        `;
        box.appendChild(leg2);

        container.appendChild(box);
    });

    if (currentRoundBye) {
        const byeCard = document.createElement('div');
        byeCard.className = 'bye-card';
        byeCard.style.padding = "15px";
        byeCard.innerHTML = `
            <span>⏩ <strong>${currentRoundBye.name}</strong> has a system bye this round.</span>
            <span class="bye-badge">+1 Point</span>
        `;
        container.appendChild(byeCard);
    }

    if (!isTournamentOver) {
        checkRoundCompletion();
    }
}

function updateLegResult(matchIdx, legNum, value) {
    const match = currentRoundMatches[matchIdx];
    if (legNum === 1) match.leg1Result = value;
    if (legNum === 2) match.leg2Result = value;
    
    renderSwissDashboard();
}

function checkRoundCompletion() {
    const allMatchesFinished = currentRoundMatches.every(m => m.leg1Result !== "" && m.leg2Result !== "");
    const actionBtn = document.getElementById('next-round-action');

    if (allMatchesFinished) {
        actionBtn.classList.remove('hidden');
    } else {
        actionBtn.classList.add('hidden');
    }
}

function generateNextSwissRound() {
    // Commit and accumulate round scores
    currentRoundMatches.forEach(match => {
        let p1 = players.find(p => p.name === match.p1);
        let p2 = players.find(p => p.name === match.p2);

        let p1Gained = 0;
        let p2Gained = 0;

        if (match.leg1Result === "1-0") p1Gained += 1;
        if (match.leg1Result === "0.5-0.5") { p1Gained += 0.5; p2Gained += 0.5; }
        if (match.leg1Result === "0-1") p2Gained += 1;

        if (match.leg2Result === "1-0") p2Gained += 1;
        if (match.leg2Result === "0.5-0.5") { p1Gained += 0.5; p2Gained += 0.5; }
        if (match.leg2Result === "0-1") p1Gained += 1;

        if (p1Gained > p2Gained) {
            p1.score += 1;
        } else if (p2Gained > p1Gained) {
            p2.score += 1;
        } else {
            p1.score += 0.5;
            p2.score += 0.5;
        }

        p1.history.push(p2.name);
        p2.history.push(p1.name);
    });

    if (currentRoundBye) {
        let bPlayer = players.find(p => p.name === currentRoundBye.name);
        if (bPlayer) {
            bPlayer.score += 1;
            bPlayer.receivedBye = true;
            bPlayer.history.push("BYE");
        }
    }

    roundsHistory.push([...currentRoundMatches]);
    currentRoundNum++;
    makeSwissPairings();
}

function finalizeTournament() {
    isTournamentOver = true;
    
    // Hide standard progression elements
    document.getElementById('next-round-action').classList.add('hidden');
    document.getElementById('manual-stop-btn').classList.add('hidden');

    players.sort((a, b) => b.score - a.score);
    const champion = players[0].name;

    const summaryCard = document.createElement('div');
    summaryCard.style = "text-align:center; padding:30px; background:#e8f5e9; border: 2px solid #2e7d32; border-radius:8px; margin-top: 25px; width: 100%;";
    summaryCard.innerHTML = `
        <h2 style="color:#1b5e20; font-size:1.8rem; margin-bottom:10px;">🏆 Tournament Locked by Arbiter 🏆</h2>
        <p style="font-size:1.3rem; font-weight:bold;">Grand Champion: ${champion} (${players[0].score} pts)</p>
        <p style="font-size:0.9rem; margin-top:5px; color:#555;">Final classifications compiled based on completed round data loops.</p>
        <button onclick="location.reload()" style="margin-top:15px; background-color:#424242; color:#fff; border:none; padding:10px 20px; border-radius:4px; cursor:pointer;">Setup New Event</button>
    `;
    
    renderSwissDashboard();
    document.getElementById('swiss-pairings-container').appendChild(summaryCard);
    document.getElementById('current-round-title').innerText = "🏆 Final Standings Freeze-Frame";
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}