let players = [];
let roundsData = [];
let selectedTimeControl = "";

function startTournament() {
    const textInput = document.getElementById('player-names').value;
    selectedTimeControl = document.getElementById('time-control').value;
    
    // Split input into rows, remove spacing, and ignore empty rows
    players = textInput.split('\n')
        .map(name => name.trim())
        .filter(name => name.length > 0);

    if (players.length < 2) {
        alert('Please enter at least 2 players to run a round robin tournament.');
        return;
    }

    // Toggle panel views
    document.getElementById('setup-container').classList.add('hidden');
    document.getElementById('tournament-dashboard').classList.remove('hidden');

    // Display the selected time control in the dashboard panel
    document.getElementById('display-time-control').innerText = `⏱️ ${selectedTimeControl}`;

    generateRoundRobinSchedule();
    calculateAndRenderStandings();
    renderRounds();
}

// Standard Circle/Berger pairing method algorithm for generating fair matches
function generateRoundRobinSchedule() {
    let list = [...players];
    
    // Handle odd number of players by injecting a "BYE" slot
    if (list.length % 2 !== 0) {
        list.push("BYE");
    }

    const numPlayers = list.length;
    const numRounds = numPlayers - 1;
    const halfSize = numPlayers / 2;

    roundsData = [];

    for (let round = 0; round < numRounds; round++) {
        const roundMatches = [];
        const roundByes = [];

        for (let i = 0; i < halfSize; i++) {
            const player1 = list[i];
            const player2 = list[numPlayers - 1 - i];

            if (player1 === "BYE") {
                roundByes.push(player2);
            } else if (player2 === "BYE") {
                roundByes.push(player1);
            } else {
                // Alternates home/away assignments round-by-round (White vs Black color balance)
                if (round % 2 === 0) {
                    roundMatches.push({ white: player1, black: player2, result: "" });
                } else {
                    roundMatches.push({ white: player2, black: player1, result: "" });
                }
            }
        }
        
        roundsData.push({
            roundNumber: round + 1,
            matches: roundMatches,
            byes: roundByes
        });

        // Rotate positions in the circle setup algorithm, leaving index 0 static
        list.splice(1, 0, list.pop());
    }
}

function renderRounds() {
    const container = document.getElementById('rounds-container');
    container.innerHTML = '';

    roundsData.forEach((round, rIndex) => {
        const roundDiv = document.createElement('div');
        roundDiv.className = 'round-container';

        const header = document.createElement('div');
        header.className = 'round-header';
        header.innerText = `Round ${round.roundNumber}`;
        roundDiv.appendChild(header);

        // Map and render interactive match lines
        round.matches.forEach((match, mIndex) => {
            const matchRow = document.createElement('div');
            matchRow.className = 'match-row';

            const whiteDiv = document.createElement('div');
            whiteDiv.className = 'player-home';
            whiteDiv.innerText = match.white;

            const selectDiv = document.createElement('div');
            selectDiv.innerHTML = `
                <select class="score-selector" onchange="updateMatchResult(${rIndex}, ${mIndex}, this.value)">
                    <option value="" ${match.result === '' ? 'selected' : ''}>vs</option>
                    <option value="1-0" ${match.result === '1-0' ? 'selected' : ''}>1 - 0</option>
                    <option value="0.5-0.5" ${match.result === '0.5-0.5' ? 'selected' : ''}>½ - ½</option>
                    <option value="0-1" ${match.result === '0-1' ? 'selected' : ''}>0 - 1</option>
                </select>
            `;

            const blackDiv = document.createElement('div');
            blackDiv.className = 'player-away';
            blackDiv.innerText = match.black;

            matchRow.appendChild(whiteDiv);
            matchRow.appendChild(selectDiv);
            matchRow.appendChild(blackDiv);
            roundDiv.appendChild(matchRow);
        });

        // Show row indicating who gets a bye rest period
        round.byes.forEach(player => {
            const byeRow = document.createElement('div');
            byeRow.className = 'bye-row';
            byeRow.innerText = `BYE (No Match): ${player}`;
            roundDiv.appendChild(byeRow);
        });

        container.appendChild(roundDiv);
    });
}

function updateMatchResult(roundIdx, matchIdx, outcomeValue) {
    roundsData[roundIdx].matches[matchIdx].result = outcomeValue;
    calculateAndRenderStandings();
}

function calculateAndRenderStandings() {
    // 1. Initialize stats for each player
    const stats = {};
    players.forEach((p, index) => {
        stats[p] = { 
            name: p, 
            played: 0, 
            won: 0, 
            drawn: 0, 
            lost: 0, 
            points: 0,
            resultsAgainst: {} // Maps opponent names to structural table outcomes
        };
    });

    // 2. Parse match records from round histories
    roundsData.forEach(round => {
        round.matches.forEach(match => {
            const w = match.white;
            const b = match.black;

            if (match.result === "1-0") {
                stats[w].played++; stats[w].won++; stats[w].points += 1;
                stats[b].played++; stats[b].lost++;
                
                stats[w].resultsAgainst[b] = "1";
                stats[b].resultsAgainst[w] = "0";
            } else if (match.result === "0-1") {
                stats[w].played++; stats[w].lost++;
                stats[b].played++; stats[b].won++; stats[b].points += 1;
                
                stats[w].resultsAgainst[b] = "0";
                stats[b].resultsAgainst[w] = "1";
            } else if (match.result === "0.5-0.5") {
                stats[w].played++; stats[w].drawn++; stats[w].points += 0.5;
                stats[b].played++; stats[b].drawn++; stats[b].points += 0.5;
                
                stats[w].resultsAgainst[b] = "½";
                stats[b].resultsAgainst[w] = "½";
            }
        });
    });

    // 3. Sort players: Points -> Total Wins -> Alphabetical
    const sortedPlayers = Object.values(stats).sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.won !== a.won) return b.won - a.won;
        return a.name.localeCompare(b.name);
    });

    // 4. Render Dynamic Cross-Table Headers
    const thead = document.getElementById('standings-head');
    let headerRow = `<tr>
        <th style="width: 5%; text-align: center;">#</th>
        <th style="width: 25%;">Player</th>`;
    
    // Create cross-reference columns
    sortedPlayers.forEach((p, idx) => {
        headerRow += `<th style="text-align: center; width: 5%;" title="${p.name}">${idx + 1}</th>`;
    });

    // Append calculation columns
    headerRow += `
        <th style="text-align: center; width: 7%;">Pld</th>
        <th style="text-align: center; width: 7%;">W</th>
        <th style="text-align: center; width: 7%;">D</th>
        <th style="text-align: center; width: 7%;">L</th>
        <th style="text-align: center; width: 12%;">Pts</th>
    </tr>`;
    thead.innerHTML = headerRow;

    // 5. Render Grid Rows
    const tbody = document.getElementById('standings-body');
    tbody.innerHTML = '';

    sortedPlayers.forEach((rowPlayer, rowIndex) => {
        const tr = document.createElement('tr');
        
        let rowHTML = `
            <td class="text-center font-bold">${rowIndex + 1}</td>
            <td class="font-bold">${rowPlayer.name}</td>
        `;

        // Map outcomes horizontally against opposing dynamic index columns
        sortedPlayers.forEach((colPlayer, colIndex) => {
            if (rowIndex === colIndex) {
                rowHTML += `<td class="cross-diagonal"></td>`;
            } else {
                const cellResult = rowPlayer.resultsAgainst[colPlayer.name] || "";
                rowHTML += `<td class="text-center font-bold match-cell">${cellResult}</td>`;
            }
        });

        // Add numerical point balances to trailing side elements
        rowHTML += `
            <td class="text-center">${rowPlayer.played}</td>
            <td class="text-center">${rowPlayer.won}</td>
            <td class="text-center">${rowPlayer.drawn}</td>
            <td class="text-center">${rowPlayer.lost}</td>
            <td class="text-center font-bold" style="color: var(--primary-color); background-color: #f1f3f5;">${rowPlayer.points}</td>
        `;
        
        tr.innerHTML = rowHTML;
        tbody.appendChild(tr);
    });
}