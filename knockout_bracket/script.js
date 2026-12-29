let tournamentRounds = []; // Array of rounds, each containing matches/byes structures
let currentRoundIndex = 0;
let selectedTimeControl = "5 min"; // Global variable to store chosen main time control
let selectedArmageddonControl = "5 min each"; // Global variable to store chosen Armageddon equal-time format

function startTournament() {
    const textInput = document.getElementById('player-names').value;
    let initialPlayers = textInput.split('\n')
        .map(name => name.trim())
        .filter(name => name.length > 0);

    if (initialPlayers.length < 2) {
        alert('Please enter at least 2 players to start a bracket.');
        return;
    }

    // Capture selections from setup screen DOM elements
    const timeSelector = document.getElementById('time-control');
    const armageddonSelector = document.getElementById('armageddon-time');
    
    if (timeSelector) selectedTimeControl = timeSelector.value;
    if (armageddonSelector) selectedArmageddonControl = armageddonSelector.value;

    shuffleArray(initialPlayers);
    tournamentRounds = [];
    currentRoundIndex = 0;

    // Build out initial structural round setup
    setupInitialRound(initialPlayers);

    document.getElementById('setup-container').classList.add('hidden');
    document.getElementById('tournament-dashboard').classList.remove('hidden');

    renderBracketTree();
    checkRoundCompletion();
}

function setupInitialRound(players) {
    const totalPlayers = players.length;
    const isPowerOfTwo = (totalPlayers & (totalPlayers - 1)) === 0;
    
    let matches = [];
    let byes = [];

    if (!isPowerOfTwo) {
        let nextLowerPower = 1;
        while (nextLowerPower * 2 < totalPlayers) {
            nextLowerPower *= 2;
        }

        const numMatches = totalPlayers - nextLowerPower;
        const numByes = nextLowerPower - numMatches;

        byes = players.slice(0, numByes).map(name => ({ player: name }));
        const playingPool = players.slice(numByes);

        for (let i = 0; i < playingPool.length; i += 2) {
            matches.push({
                p1: playingPool[i],
                p2: playingPool[i+1],
                leg1Result: "",
                leg2Result: "",
                tieWinner: "",
                winner: ""
            });
        }
    } else {
        for (let i = 0; i < totalPlayers; i += 2) {
            matches.push({
                p1: players[i],
                p2: players[i+1],
                leg1Result: "",
                leg2Result: "",
                tieWinner: "",
                winner: ""
            });
        }
    }

    tournamentRounds.push({ name: getRoundLabel(players.length), matches, byes });
}

function getRoundLabel(poolSize) {
    if (poolSize === 2) return "Grand Finals";
    if (poolSize === 4) return "Semifinals";
    if (poolSize === 8) return "Quarterfinals";
    return `Round of ${poolSize}`;
}

function renderBracketTree() {
    const container = document.getElementById('bracket-tree-container');
    container.innerHTML = '';

    tournamentRounds.forEach((round, rIdx) => {
        const roundColumn = document.createElement('div');
        roundColumn.className = `round-column ${rIdx > currentRoundIndex ? 'future-round' : ''}`;
        
        const roundHeader = document.createElement('div');
        roundHeader.className = 'round-column-header';
        roundHeader.innerText = round.name;
        roundColumn.appendChild(roundHeader);

        // Render Active Matches in this Round Column
        round.matches.forEach((match, mIdx) => {
            const box = document.createElement('div');
            box.className = 'matchup-box';
            if (match.winner) box.classList.add('completed');
            if (rIdx !== currentRoundIndex) box.classList.add('disabled-box');

            const header = document.createElement('div');
            header.className = 'matchup-header';
            header.innerHTML = `<span>Match ${mIdx + 1} (${selectedTimeControl})</span> <span>${match.winner ? '✓' : 'Live'}</span>`;
            box.appendChild(header);

            // Leg 1
            const leg1 = document.createElement('div');
            leg1.className = 'leg-row';
            leg1.innerHTML = `
                <div class="player-white ${match.winner === match.p1 ? 'won-player':''}"><span class="leg-label">W</span>${match.p1 || 'TBD'}</div>
                <div>
                    <select class="score-selector" ${rIdx !== currentRoundIndex || !match.p1 || !match.p2 ? 'disabled' : ''} onchange="updateLegResult(${rIdx}, ${mIdx}, 1, this.value)">
                        <option value="" ${match.leg1Result === '' ? 'selected' : ''}>vs</option>
                        <option value="1-0" ${match.leg1Result === '1-0' ? 'selected' : ''}>1-0</option>
                        <option value="0.5-0.5" ${match.leg1Result === '0.5-0.5' ? 'selected' : ''}>½-½</option>
                        <option value="0-1" ${match.leg1Result === '0-1' ? 'selected' : ''}>0-1</option>
                    </select>
                </div>
                <div class="player-black ${match.winner === match.p2 ? 'won-player':''}">${match.p2 || 'TBD'}<span class="leg-label" style="margin-left:10px; margin-right:0;">B</span></div>
            `;
            box.appendChild(leg1);

            // Leg 2
            const leg2 = document.createElement('div');
            leg2.className = 'leg-row';
            leg2.innerHTML = `
                <div class="player-white ${match.winner === match.p2 ? 'won-player':''}"><span class="leg-label">W</span>${match.p2 || 'TBD'}</div>
                <div>
                    <select class="score-selector" ${rIdx !== currentRoundIndex || !match.p1 || !match.p2 ? 'disabled' : ''} onchange="updateLegResult(${rIdx}, ${mIdx}, 2, this.value)">
                        <option value="" ${match.leg2Result === '' ? 'selected' : ''}>vs</option>
                        <option value="1-0" ${match.leg2Result === '1-0' ? 'selected' : ''}>1-0</option>
                        <option value="0.5-0.5" ${match.leg2Result === '0.5-0.5' ? 'selected' : ''}>½-½</option>
                        <option value="0-1" ${match.leg2Result === '0-1' ? 'selected' : ''}>0-1</option>
                    </select>
                </div>
                <div class="player-black ${match.winner === match.p1 ? 'won-player':''}">${match.p1 || 'TBD'}<span class="leg-label" style="margin-left:10px; margin-right:0;">B</span></div>
            `;
            box.appendChild(leg2);

            // Armageddon Playoff Row
            if (isTiebreakerRequired(match)) {
                const tieRow = document.createElement('div');
                tieRow.className = 'tiebreaker-row';
                tieRow.innerHTML = `
                    <div style="display: flex; flex-direction: column; width: 100%; align-items: center; gap: 4px;">
                        <span style="font-size: 0.72rem; font-weight: bold; color: #b26a00; text-transform: uppercase; letter-spacing: 0.05em;">💥 Armageddon Playoff (${selectedArmageddonControl})</span>
                        <select class="score-selector" ${rIdx !== currentRoundIndex ? 'disabled' : ''} style="border-color: var(--tiebreaker-color); width: 100%; text-align: center;" onchange="updateTieBreak(${rIdx}, ${mIdx}, this.value)">
                            <option value="" ${match.tieWinner === '' ? 'selected' : ''}>Select Tiebreaker Winner</option>
                            <option value="${match.p1}" ${match.tieWinner === match.p1 ? 'selected' : ''}>${match.p1}</option>
                            <option value="${match.p2}" ${match.tieWinner === match.p2 ? 'selected' : ''}>${match.p2}</option>
                        </select>
                    </div>
                `;
                box.appendChild(tieRow);
            }

            roundColumn.appendChild(box);
        });

        // Render Byes in this Round Column
        round.byes.forEach(bye => {
            const byeDiv = document.createElement('div');
            byeDiv.className = 'bye-card';
            byeDiv.innerHTML = `
                <span>⏩ <strong>${bye.player}</strong></span>
                <span class="bye-badge">BYE</span>
            `;
            roundColumn.appendChild(byeDiv);
        });

        container.appendChild(roundColumn);
    });
}

function updateLegResult(roundIdx, matchIdx, legNum, value) {
    const match = tournamentRounds[roundIdx].matches[matchIdx];
    if (legNum === 1) match.leg1Result = value;
    if (legNum === 2) match.leg2Result = value;
    
    evaluateMatchWinner(match);
    renderBracketTree();
    checkRoundCompletion();
}

function updateTieBreak(roundIdx, matchIdx, value) {
    const match = tournamentRounds[roundIdx].matches[matchIdx];
    match.tieWinner = value;
    match.winner = value;
    
    renderBracketTree();
    checkRoundCompletion();
}

function isTiebreakerRequired(match) {
    if (!match.leg1Result || !match.leg2Result) return false;
    return calculatePlayer1Aggregate(match) === 1.0;
}

function calculatePlayer1Aggregate(match) {
    let p1Points = 0;
    if (match.leg1Result === "1-0") p1Points += 1;
    if (match.leg1Result === "0.5-0.5") p1Points += 0.5;
    if (match.leg2Result === "0-1") p1Points += 1;
    if (match.leg2Result === "0.5-0.5") p1Points += 0.5;
    return p1Points;
}

function evaluateMatchWinner(match) {
    if (!match.leg1Result || !match.leg2Result) {
        match.winner = "";
        match.tieWinner = "";
        return;
    }
    const p1Total = calculatePlayer1Aggregate(match);
    if (p1Total > 1.0) {
        match.winner = match.p1;
    } else if (p1Total < 1.0) {
        match.winner = match.p2;
    } else {
        match.winner = match.tieWinner;
    }
}

function checkRoundCompletion() {
    const currentRound = tournamentRounds[currentRoundIndex];
    const allMatchesFinished = currentRound.matches.every(m => m.winner !== "");
    const actionBtn = document.getElementById('next-round-action');
    const advanceBtn = document.getElementById('advance-btn');

    if (allMatchesFinished) {
        actionBtn.classList.remove('hidden');
        if (currentRound.matches.length === 1 && currentRound.byes.length === 0) {
            advanceBtn.innerText = "Complete Tournament & Declare Winner";
        } else {
            advanceBtn.innerText = "Advance Winners to Next Round Column";
        }
    } else {
        actionBtn.classList.add('hidden');
    }
}

function advanceToNextRound() {
    const currentRound = tournamentRounds[currentRoundIndex];
    const matchWinners = currentRound.matches.map(m => m.winner);
    const byePlayers = currentRound.byes.map(b => b.player);
    const advancingPool = [...matchWinners, ...byePlayers];

    if (advancingPool.length === 1) {
        document.getElementById('next-round-action').classList.add('hidden');
        const champion = advancingPool[0];
        
        const summaryCard = document.createElement('div');
        summaryCard.style = "text-align:center; padding:30px; background:#e8f5e9; border: 2px solid #2e7d32; border-radius:8px; margin-top: 20px; width: 100%;";
        summaryCard.innerHTML = `
            <h2 style="color:#1b5e20; font-size:1.8rem; margin-bottom:10px;">🏆 Tournament Completed! 🏆</h2>
            <p style="font-size:1.3rem; font-weight:bold;">Grand Champion: ${champion}</p>
            <button onclick="location.reload()" style="margin-top:15px; background-color:#424242;">Reset Board</button>
        `;
        document.getElementById('bracket-tree-wrapper').appendChild(summaryCard);
        return;
    }

    let nextMatches = [];
    for (let i = 0; i < advancingPool.length; i += 2) {
        nextMatches.push({
            p1: advancingPool[i],
            p2: advancingPool[i+1] || "", 
            leg1Result: "",
            leg2Result: "",
            tieWinner: "",
            winner: ""
        });
    }

    tournamentRounds.push({
        name: getRoundLabel(advancingPool.length),
        matches: nextMatches,
        byes: []
    });

    currentRoundIndex++;
    renderBracketTree();
    checkRoundCompletion();
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}