const board = document.getElementById("board");
const statustext = document.getElementById("status");
const difficulty = document.getElementById("difficulty");
const audiocontext = new (window.AudioContext || window.webkitAudioContext)();

let thinking = false;
let grid = [];
let currentplayer = "red";
let gameover = false;
let playerscore = Number(localStorage.getItem("playerscore")) || 0;
let botscore = Number(localStorage.getItem("botscore")) || 0;
let drawscore = Number(localStorage.getItem("drawscore")) || 0;
let totalmatches = Number(localStorage.getItem("totalmatches")) || 0;
let playername = localStorage.getItem("playername") || "You";
let bottimer;
let movehistory = [];
let soundenabled = true;
let playerstreak = 0;
let botstreak = 0;
let bestplayerstreak = Number(localStorage.getItem("bestplayerstreak")) || 0;
let bestbotstreak = Number(localStorage.getItem("bestbotstreak")) || 0;
let matchsecond = 0;
let matchtimerinterval = null;
let matchstarted = false;
let paused = false;
let movecount = 0;
let movestack = [];
let savedmatchhistory = JSON.parse(localStorage.getItem("savedmatchhistory")) || [];
let gamemode = "bot";
let player2name = localStorage.getItem("player2name") || "player 2";
let botmodeplayerscore = Number(localStorage.getItem("botmodeplayerscore")) || 0;
let botmodebotscore = Number(localStorage.getItem("botmodebotscore")) || 0;
let twoplayer1score = Number(localStorage.getItem("twoplayer1score")) || 0;
let twoplayer2score = Number(localStorage.getItem("twoplayer2score")) || 0;
let botmodematches = Number(localStorage.getItem("botmodematches")) || 0;
let twoplayermatches = Number(localStorage.getItem("twoplayermatches")) || 0; //twoplayermathces typo
let botmodedraws = Number(localStorage.getItem("botmodedraws")) || 0;
let twoplayerdraws = Number(localStorage.getItem("twoplayerdraws")) || 0;
let easymatches = Number(localStorage.getItem("easymatches")) || 0;
let mediummatches = Number(localStorage.getItem("mediummatches")) || 0;
let hardmatches = Number(localStorage.getItem("hardmatches")) || 0;
let easywins = Number(localStorage.getItem("easywins")) || 0;
let mediumwins = Number(localStorage.getItem("mediumwins")) || 0;
let hardwins = Number(localStorage.getItem("hardwins")) || 0;
let unlockedachievment = JSON.parse(localStorage.getItem("unlockedachievments")) || [];
let achievementtoasttimer;
let replayhistory = [];
let currentreplayindex = 0;
//let replayboard = 0;
let replayboard = Array.from({ length: 6 }, () => Array(7).fill(null));

const achievements = [
    {id: "firstwin", name: "first win", description: "win your first match"},
    {id: "threewins", name: "getting better", description: "win 3 matches"},
    {id: "fivestreak", name: "on fire", description: "reach five win streak"}
];

function renderreplayboard() {
    const replayboardelement = document.getElementById("replayboard");
    if (!replayboardelement) return;

    const history = Array.isArray(replayhistory) ? replayhistory : [];
    const safeIndex = Math.max(0, Math.min(Number(currentreplayindex) || 0, history.length));

    replayboardelement.innerHTML = "";
    replayboard = Array.from({ length: 6 }, () => Array(7).fill(null));

    for (let i = 0; i < safeIndex; i++) {
        const move = history[i];
        if (move && replayboard[move.row] && move.col >= 0 && move.col < 7) {
            replayboard[move.row][move.col] = move.player;
        }
    }

    for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 7; col++) {
            const cell = document.createElement("div");
            cell.className = "replaycell";
            if (replayboard[row][col]) {
                cell.classList.add(replayboard[row][col]);
            }
            replayboardelement.appendChild(cell);
        }
    }

    const moveInfo = document.getElementById("replaymoveinfo");
    const statusEl = document.getElementById("replaystatus");

    if (moveInfo) {
        moveInfo.textContent = `move ${safeIndex} / ${history.length}`;
    }

    if (statusEl) {
        statusEl.textContent = safeIndex === history.length
            ? "replay finished."
            : "replaying match........";
    }
}

function previousreplaymove() {
    if (currentreplayindex <= 0) return;
    currentreplayindex--;
    renderreplayboard();
}

function nextreplaymove() {
    if (!Array.isArray(replayhistory) || currentreplayindex >= replayhistory.length) return;
    currentreplayindex++;
    renderreplayboard();
}

function startreplay(moves = movestack) {
    replayhistory = Array.isArray(moves) ? [...moves] : [];
    currentreplayindex = 0;

    const replaySection = document.getElementById("replaysection");
    if (replaySection) {
        replaySection.style.display = "block";
    }

    renderreplayboard();
}

function updatebotpersonality() {
    const personality = document.getElementById("botpersonality");

    if (difficulty.value === "easy") {
        personality.textContent = "I just discover this game";
    }

    else if (difficulty.value === "medium") {
        personality.textContent = "I can play this game well, good luck!";
    }

    else {
        personality.textContent = "good luck trying to beat me!";
    }
}

difficulty.addEventListener("change", updatebotpersonality);

updatebotpersonality();

function togglesound() {
    soundenabled = !soundenabled;

    document.getElementById("soundtoggle").textContent = soundenabled ? "SOUND: ON" : "SOUND: OFF";
}

function playsound(frequency, duration, type = "sine") {
    if (!soundenabled) return;

    const oscillator = audiocontext.createOscillator();
    const gain = audiocontext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.15, audiocontext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audiocontext.currentTime + duration);

    oscillator.connect(gain);
    gain.connect(audiocontext.destination);

    oscillator.start();
    oscillator.stop(audiocontext.currentTime + duration);
}

function createboard() {
    board.innerHTML = "";
    grid = [];

    for (let row = 0; row < 6; row++) {
        grid[row] = [];

        for (let col = 0; col < 7; col++) {
            grid[row][col] = null;

            const cell = document.createElement("div");
            cell.classList.add("cell");

            cell.addEventListener("click", () => {
                droppiece(col);
            });

            board.appendChild(cell);
        }
    }
}

function droppiece(col) {
    if (gameover || thinking || (gamemode === "bot" && currentplayer === "yellow") || !matchstarted || paused) return;
    if (gameover) return;

    for (let row = 5; row >= 0; row--) {
        if (grid[row][col] === null) {
            grid[row][col] = currentplayer;

            replayhistory.push({
                row: row, col: col, player: currentplayer
            });

            movestack.push({row: row, col: col, player: currentplayer});
            movecount++;
            document.getElementById("movecount").textContent = movecount;
            startmatchtimer();
            updatehistory(currentplayer, col);
            playsound(400, 0.12);

            renderboard();

            if (checkwin(row, col)) {
                playsound(700, 0.2);
                setTimeout(() => playsound(900, 0.3), 200);
                statustext.textContent = currentplayer.toUpperCase() + " WINS!";
                highlightwinningpieces(row, col, currentplayer);
                totalmatches++;

                if (gamemode === "bot") {
                    botmodematches++;
                } else {
                    twoplayermatches++;  
                }

                if (currentplayer === "red") {
                    playerstreak++;
                    botstreak = 0;
                    bestplayerstreak = Math.max(bestplayerstreak, playerstreak);
                } else {
                    botstreak++;
                    playerstreak = 0;
                    bestbotstreak = Math.max(bestbotstreak, botstreak);
                }

                clearInterval(matchtimerinterval);
                matchtimerinterval = null;

                //firstwin unlocks on win1
                if (currentplayer === "red") {
                    if (gamemode === "bot") {
                        botmodeplayerscore++;
                    } else {
                        twoplayer1score++;
                    }
                } else {
                    if (gamemode === "bot") {
                        botmodebotscore++;
                    } else {
                        twoplayer2score++;
                    }
                }

                gameover = true;
                showresult(currentplayer);
                updatemodestatistic();
                updatestatistics();
                updatescoreboard();
                return;
            }

            if (grid.every(row => row.every(cell => cell !== null))) {
                totalmatches++;

                if (gamemode === "bot") {
                    botmodematches++;
                    botmodedraws++;
                } else {
                    twoplayermatches++;
                    twoplayerdraws++;
                }
 
                playerstreak = 0;
                botstreak = 0;
                statustext.textContent = "DRAW!";
                clearInterval(matchtimerinterval);
                matchtimerinterval = null;
                playsound(350, 0.4, "triangle");
                gameover = true;
                drawscore++;
                updatescoreboard();
                showresult("draw");
                updatestatistics();
                updatemodestatistic();
                return;
            }

            statustext.classList.remove("thinking");

            if (gamemode === "bot") {
                currentplayer = "yellow";
                thinking = true;
                statustext.textContent = "bot thinkingg...";
                statustext.classList.add("thinking");

                bottimer = setTimeout(botmove, 900);
                updateturnindicator();
            } else {
                currentplayer = currentplayer === "red" ? "yellow" : "red";

                statustext.textContent = currentplayer === "red" ? playername + "'S TURN" : player2name.toUpperCase() + "'S TURN";

                updateturnindicator();
            }

            return;
        }
    }
    updateturnindicator();
}

function renderboard() {
    const cells = board.children;

    for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 7; col++) {
            const cell = cells[row * 7 + col];

            cell.className = "cell";

            if (grid[row][col]) {
                cell.classList.add(grid[row][col]);
            }
        }
    }
}

function checkwin(row, col, player = currentplayer) {
    const directions = [
        [0,1],
        [1,0],
        [1,1],
        [1,-1]
    ];

    for (const [dr, dc] of directions) {
        let count = 1;

        for (const direction of [-1, 1]) {
            let r = row + dr * direction;
            let c = col + dc * direction;

            while (
                r >= 0 && r < 6 && c >= 0 && c < 7 && grid[r][c] === player
            ) {
                count++;
                r += dr * direction;
                c += dc * direction;
            }
        }

        if (count >= 4) return true;
    }

    return false;
}

function restartgame() {
    const confirmrestart = confirm("restart match?");

    if (!confirmrestart) return;

    clearTimeout(bottimer);
    thinking = false;
    currentplayer = "red";
    replayhistory = [];
    currentreplayindex = 0;
    paused = false;
    gameover = false;
    movecount = 0;
    document.getElementById("movecount").textContent = "0";
    movehistory = [];
    matchstarted = false;
    startcountdown();
    statustext.classList.remove("thinking");
    statustext.textContent = "YOUR TURN";
    document.getElementById("movelist").innerHTML = "";
    clearInterval(matchtimerinterval);
    matchtimerinterval = null;
    matchsecond = 0;
    document.getElementById("timerdisplay").textContent = "00:00";
    document.getElementById("resultscreen").style.display = "none";
    document.getElementById("confetticontainer").innerHTML = "";
    createboard();
    updateturnindicator();
    updatescoreboard();
}

function randommove() {
    let moves = [];

    for (let col = 0; col < 7; col++) {
        if (grid[0][col] === null) {
            moves.push(col);
        }
    }

    return moves[Math.floor(Math.random() * moves.length)];
}

function findwinningmove(player) {
    for (let col = 0; col < 7; col++) {
        let row = 5;

        while (row >= 0 && grid[row][col] !== null) {
            row--;
        }

        if (row < 0) continue;

        grid[row][col] = player;

        let won = checkwin(row, col, player);

        grid[row][col] = null;

        if (won) return col;
    }

    return -1;
}

function mediummove() {
    let move = findwinningmove("yellow");

    if (move !== -1 ) return move;

    move = findwinningmove("red");

    if (move !== -1) return move;

    return randommove();
}

function botmove() {
    let level = difficulty.value;
    let col;

    if (level === "easy") {
        col = randommove();
    } else if (level === "medium") {
        col = mediummove();
    } else {
        col = hardmove();
    }

    let row = 5;

    while (row >= 0 && grid[row][col] !== null) {
        row--;
    }

    grid[row][col] = "yellow";

    replayhistory.push({
        row: row,
        col: col, 
        player: "yellow"
    });

    movecount++;
    movestack.push({row: row, col: col, player: "yellow"});
    document.getElementById("movecount").textContent = movecount;
    updatehistory("yellow", col);
    playsound(300, 0.12);

    renderboard();

    if (checkwin(row, col)) {
        playsound(250, 0.3, "triangle");
        statustext.textContent = "BOT WINS!!";
        clearInterval(matchtimerinterval);
        matchtimerinterval = null;
        statustext.classList.remove("thinking");
        highlightwinningpieces(row, col, "yellow");
        totalmatches++;
        botstreak++;
        playerstreak = 0;

        bestbotstreak = Math.max(bestbotstreak, botstreak);

        //increment bot score b4 showresult()
        if (gamemode === "bot") {
            botmodebotscore++;
            botmodematches++;
        } else {
            twoplayer2score++;
            twoplayermatches++;
        }

        gameover = true;
        showresult("yellow");
        thinking = false;

        updatestatistics();
        updatemodestatistic();
        updatescoreboard();
        return;
    }

    if (grid[0].every(cell => cell !== null)) {   // top row full = board full
        statustext.textContent = "DRAW!";
        clearInterval(matchtimerinterval);
        matchtimerinterval = null;
        totalmatches++;

        if (gamemode === "bot") {
            botmodedraws++;
        } else {
            twoplayerdraws++;
        }

        playerstreak = 0;
        botstreak = 0;
        statustext.classList.remove("thinking");
        playsound(350, 0.4, "triangle");
        gameover = true;
        showresult("draw");
        thinking = false;
        drawscore++;
        updatestatistics();
        updatemodestatistic();
        updatescoreboard();
        return;
    }

    currentplayer = "red";
    thinking = false;
    statustext.textContent = "YOUR TURN";
    statustext.classList.remove("thinking");
    updateturnindicator();
}

const columnorder = [3, 2, 4, 1, 5, 0, 6];

function hardmove() {
    let bestscore = -Infinity;
    let bestcol = null;

    for (const col of columnorder) {
        let row = 5;

        while (row >= 0 && grid[row][col] !== null) {
            row--;
        }

        if (row < 0) continue;

        grid[row][col] = "yellow";

        let score;

        if (checkwin(row, col, "yellow")) {
            score = 1000000;
        } else {
            score = minimax(5, false, -Infinity, Infinity);
        }

        grid[row][col] = null;

        if (score > bestscore) {
            bestscore = score;
            bestcol = col;
        }
    }

    return bestcol;
}

function minimax(depth, maximizing, a, b) {
    if (depth === 0) {
        return evaluateboard();
    }

    let player = maximizing ? "yellow" : "red";
    let bestscore = maximizing ? -Infinity : Infinity;
    let moved = false;

    for (const col of columnorder) {
        let row = 5;

        while (row >= 0 && grid[row][col] !== null) {
            row--;
        }

        if (row < 0) continue;

        moved = true;
        grid[row][col] = player;

        let score;

        if (checkwin(row, col, player)) {
            score = maximizing ? 100000 + depth : -100000 - depth;
        } else {
            score = minimax(depth - 1, !maximizing, a, b);
        }

        grid[row][col] = null;

        if (maximizing) {
            bestscore = Math.max(bestscore, score);
            a = Math.max(a, bestscore);
        } else {
            bestscore = Math.min(bestscore, score);
            b = Math.min(b, bestscore);
        }

        if (b <= a) break;
    }

    return moved ? bestscore : 0;
}

function evaluateboard() {
    let score = 0;

    for (let row = 0; row < 6; row++) {
        if (grid[row][3] === "yellow") score += 4;
        if (grid[row][3] === "red") score -= 4;
    }

    const directions = [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1]
    ];

    for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 7; col++) {
            for (const [dr, dc] of directions) {
                let cells = [];

                for (let i = 0; i < 4; i++) {
                    let r = row + dr * i;
                    let c = col + dc * i;

                    if (r < 0 || r >= 6 || c < 0 || c >= 7) break;

                    cells.push(grid[r][c]);
                }

                if (cells.length !== 4) continue;

                let bot = cells.filter(x => x === "yellow").length;
                let human = cells.filter(x => x === "red").length;

                if (human === 0) {
                    score += [0, 2, 10, 50, 1000][bot];
                }

                if (bot === 0) {
                    score -= [0, 2, 10, 50, 1000][human];
                }
            }
        }
    }

    return score;
}

function updatescoreboard() {
    if (gamemode === "bot") {
        document.getElementById("playerscore").textContent = botmodeplayerscore;
        document.getElementById("botscore").textContent = botmodebotscore;

        document.getElementById("redscorelabel").firstChild.textContent = playername + ": ";
        document.getElementById("yellowscorelabel").firstChild.textContent = "bot: ";
    }

    else {
        document.getElementById("playerscore").textContent = twoplayer1score;
        document.getElementById("botscore").textContent = twoplayer2score;

        document.getElementById("redscorelabel").firstChild.textContent = playername + ": ";
        document.getElementById("yellowscorelabel").firstChild.textContent = player2name + ": ";
    }

    document.getElementById("drawscore").textContent = drawscore;

    localStorage.setItem("botmodeplayerscore", botmodeplayerscore);
    localStorage.setItem("botmodebotscore", botmodebotscore);
    localStorage.setItem("twoplayer1score", twoplayer1score);
    localStorage.setItem("twoplayer2score", twoplayer2score);
    localStorage.setItem("drawscore", drawscore);
}

function updatehistory(player, col) {
    let move = document.createElement("li");
    let name = player === "red" ? playername : gamemode === "bot" ? "bot" : player2name;

    move.textContent = name + " selected column " + (col + 1);

    document.getElementById("movelist").prepend(move);

    movehistory.push({
        player: name,
        column: col + 1
    });
}

function highlightwinningpieces(row, col, player) {
    const directions = [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1]
    ];

    for (const [dr, dc] of directions) {
        let pieces = [[row, col]];

        for (const direction of [-1, 1]) {
            let r = row + dr * direction;
            let c = col + dc * direction;

            while (r >= 0 && r < 6 && c >= 0 && c < 7 && grid[r][c] === player) {
                pieces.push([r, c]);
                r += dr * direction;
                c += dc * direction;
            }
        }

        if (pieces.length >= 4) {
            pieces.forEach(([r, c]) => {
                board.children[r * 7 + c].classList.add("winner");
            });

            return;
        }
    }
}

function updatestatistics() {
    document.getElementById("totalmatches").textContent = totalmatches;

    // CHANGED: use active player win counts instead of stale playerscore
    const totalPlayerWins = botmodeplayerscore + twoplayer1score;
    let winrate = totalmatches === 0 ? 0 : Math.round((totalPlayerWins / totalmatches) * 100);

    document.getElementById("winrate").textContent = winrate + "%";
    document.getElementById("playerstreak").textContent = bestplayerstreak;
    document.getElementById("botstreak").textContent = botstreak;

    localStorage.setItem("totalmatches", totalmatches);
    localStorage.setItem("bestplayerstreak", bestplayerstreak);
    localStorage.setItem("bestbotstreak", bestbotstreak);
}

function saveplayername() {
    const input = document.getElementById("playername");
    const newname = input.value.trim();

    if (newname === "") return;

    playername = newname;
    updateavatar();
    localStorage.setItem("playername", playername);

    input.value = "";
}

function resetalldata() {
    const confirmreset = confirm("delete all data? (scores, statistics)");
    if (!confirmreset) return;

    localStorage.clear();
    location.reload();
}

function startmatchtimer() {
    if (matchtimerinterval) return;

    matchtimerinterval = setInterval(() => {
        matchsecond++;

        let minutes = Math.floor(matchsecond / 60);
        let second = matchsecond % 60;

        document.getElementById("timerdisplay").textContent = String(minutes).padStart(2, "0")
        + ":" + String(second).padStart(2, "0");
    }, 1000);
}

function startcountdown() {
    let count = 3;
    const countdown = document.getElementById("countdown");

    countdown.textContent = count;

    const countdowninterval = setInterval(() => {
        count--;

        if (count > 0) {
            countdown.textContent = count;
        } else {
            clearInterval(countdowninterval);
            countdown.textContent = "GO!";
            matchstarted = true;

            setTimeout(() => {
                countdown.textContent = "";
            }, 1000);
        }
    }, 1000);
}

function togglepause() {
    if (gameover || !matchstarted) return;

    paused = !paused;

    if (paused) {
        clearInterval(matchtimerinterval);
        matchtimerinterval = null;
    } else {
        startmatchtimer();
    }

    document.getElementById("pausebtn").textContent = paused ? "RESUME" : "PAUSE";

    statustext.textContent = paused ? "GAME PAUSED" : "YOUR TURN";
}

function updateavatar() {
    const initial = playername.charAt(0).toUpperCase();

    document.getElementById("playeravatar").textContent = initial;
}

function changetheme() {
    const theme = document.getElementById("themeselector").value;

    document.body.className = theme;
    localStorage.setItem("gametheme", theme)
}

function updateboardinfo() {
    const rows = grid.length;
    const columns = grid[0].length;

    document.getElementById("boardinfo").textContent = `board size: ${columns} x ${rows}`;
}

function undomove() {
    if (gameover || paused || thinking || movestack.length < 2) return;

    for (let i = 0; i < 2; i++) {
        const lastmove = movestack.pop();
        grid[lastmove.row][lastmove.col] = null;
        movecount--;
        movehistory.pop();
        document.getElementById("movelist").firstChild.remove();
        document.getElementById("movecount").textContent = movecount;
    }

    currentplayer = "red";
    renderboard();

    statustext.textContent = "YOUR TURN";
}    

function updateturnindicator() {
    const dot = document.getElementById("turndot");
    const label = document.getElementById("turnlabel");

    if (gameover || paused) return;

    if (currentplayer === "red") {
        dot.style.background = "red";
        label.textContent = playername.toUpperCase() + "'S TURN";
        document.getElementById("turnindicator").style.border = "4px solid red";
    }

    else {
        dot.style.background = "yellow";
        label.textContent = gamemode === "bot" ? "BOT'S TURN" : player2name.toUpperCase() + "'S TURN"; 
        document.getElementById("turnindicator").style.border = "4px solid yellow";
    }
}

function showresult(winner) {
    savematchresult(winner);

    if (gamemode === "bot") {
        if (difficulty.value === "easy") {
            easymatches++;
        } else if (difficulty.value === "medium") {
            mediummatches++;
        } else if (difficulty.value === "hard") {
            hardmatches++;
        }

        if (winner === "red") {
            if (difficulty.value === "easy") {
                easywins++;
            } else if (difficulty.value === "medium") {
                mediumwins++;
            } else if (difficulty.value === "hard") {
                hardwins++;
            }
        }
    }

    updatedifficultystatistic();
    updatedifficultyperformance();
    updatewinratechart();

    document.getElementById("resultscreen").style.display = "block";
    document.getElementById("resulttitle").textContent = winner === "red" ? playername + " wins!" : winner === "yellow" ? (gamemode === "bot" ? "bot wins!" : player2name + " wins!") : "its a draw!";

    document.getElementById("resulttime").textContent = "match time: " + String(Math.floor(matchsecond / 60)).padStart(2, "0") + ":" + String(matchsecond % 60).padStart(2, "0");

    document.getElementById("resultmoves").textContent = "total moves: " + movecount;

    const resulttitle = document.getElementById("resulttitle");

    resulttitle.classList.remove("playerwin", "botwin");

    if (winner === "red") {
        resulttitle.classList.add("playerwin");
        createconfetti();
    }
    else if (winner === "yellow") {
        resulttitle.classList.add("botwin");
    }

    checkachievment();
}

function createconfetti() {
    const container = document.getElementById("confetticontainer");
    container.innerHTML = "";

    const colors = ["red", "blue", "yellow", "green", "purple"];

    for (let i = 0; i < 20; i++) {
        const piece = document.createElement("div");

        piece.className = "confetti";
        piece.style.left = Math.random() * 100 + "vw";
        piece.style.background = colors[Math.floor(Math.random() * colors.length)];
        piece.style.animationDuration = (2 + Math.random() * 2) + "s";
        piece.style.animationDelay = Math.random() + "s";

        container.appendChild(piece);

        piece.addEventListener("animationend", () => {
            piece.remove();
        });
    }
}

function savematchresult(winner) {
    const result = {
        winner: winner,
        time: matchsecond,
        moves: movecount,
        date: new Date().toLocaleString()
    };

    savedmatchhistory.unshift(result);

    if (savedmatchhistory.length > 10) {
        savedmatchhistory.pop();
    }

    localStorage.setItem("savedmatchhistory", JSON.stringify(savedmatchhistory));

    displaysavedhistory();
}

function displaysavedhistory() {
    const list = document.getElementById("savedhistorylist");


    list.innerHTML = "";

    savedmatchhistory.forEach(match => {
        const item = document.createElement("li");

        const winnername = match.winner === "red" ? playername : match.winner === "yellow" ? "bot" : "draw";

        item.textContent = `${winnername} wins | ${match.time}s | ${match.moves} moves | ${match.date}`;

        list.appendChild(item);
    });
}

function clearmatchhistory() {
    const comfirmed = confirm("clear all recent match history?");

    if (!comfirmed) return;

    savedmatchhistory = [];

    localStorage.removeItem("savedmatchhistory");

    displaysavedhistory();
}

document.addEventListener("keydown", function(event) {
    if (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA") return;

    if (event.key >= "1" && event.key <= "7") {
        droppiece(Number(event.key) - 1);
    }

    if (event.key.toLowerCase() === "p") {
        togglepause();
    } 

    if (event.key.toLowerCase() === "r") {
        restartgame();
    }

    if (event.key.toLowerCase() === "u") {
        undomove();
    }
});

function changegamemode() {
    gamemode = document.getElementById("gamemode").value;
    restartgame();
    updatescoreboard();

    if (gamemode === "twoplayer") {
        document.getElementById("player2setting").style.display = "block";
    } else {
        document.getElementById("player2setting").style.display = "none";
    }
}

function saveplayer2name() {
    const input = document.getElementById("player2name");
    const newname = input.value.trim();

    if (newname === "") return;

    player2name = newname;
    localStorage.setItem("player2name", player2name);

    input.value = "";
    document.getElementById("player2setting").style.display = "none";

    updateturnindicator();
    updatescoreboard();
    
}

function updatemodestatistic() {
    document.getElementById("botmatches").textContent = botmodematches;
    document.getElementById("twomatches").textContent = twoplayermatches;

    let botrate = botmodematches === 0 ? 0 : Math.round((botmodeplayerscore / botmodematches) * 100);

    let player1rate = twoplayermatches === 0 ? 0 : Math.round((twoplayer1score / twoplayermatches) * 100);
    let player2rate = twoplayermatches === 0 ? 0 : Math.round((twoplayer2score / twoplayermatches) * 100);


    document.getElementById("botwinrate").textContent = botrate + "%";

    document.getElementById("twoplayer1rate").textContent = player1rate + "%";
    document.getElementById("twoplayer2rate").textContent = player2rate + "%";

    localStorage.setItem("botmodematches", botmodematches);
    localStorage.setItem("twoplayermatches", twoplayermatches);
    localStorage.setItem("botmodedraws", botmodedraws);
    localStorage.setItem("twoplayerdraws", twoplayerdraws);
}

function updatedifficultystatistic() {
    document.getElementById("easycount").textContent = easymatches;
    document.getElementById("mediumcount").textContent = mediummatches;
    document.getElementById("hardcount").textContent = hardmatches;

    localStorage.setItem("easymatches", easymatches);
    localStorage.setItem("mediummatches", mediummatches);
    localStorage.setItem("hardmatches", hardmatches);
}

function updatedifficultyperformance() {
    const easyrate = easymatches === 0 ? 0 : Math.round(easywins / easymatches * 100);
    const mediumrate = mediummatches === 0 ? 0 : Math.round(mediumwins / mediummatches * 100);
    const hardrate = hardmatches === 0 ? 0 : Math.round(hardwins / hardmatches * 100);

    document.getElementById("easywinrate").textContent = easyrate + "%";
    document.getElementById("mediumwinrate").textContent = mediumrate + "%";
    document.getElementById("hardwinrate").textContent = hardrate + "%";

    localStorage.setItem("easywins", easywins);
    localStorage.setItem("mediumwins", mediumwins);
    localStorage.setItem("hardwins", hardwins);
}

function updatewinratechart() {
    const data = [
        {
            id: "easy",
            wins: easywins,
            matches: easymatches
        },
        {
            id: "medium",
            wins: mediumwins,
            matches: mediummatches
        },
        {
            id: "hard",
            wins: hardwins,
            matches: hardmatches
        }
    ];

    data.forEach(item => {
        const rate = item.matches === 0 ? 0 : Math.round((item.wins / item.matches) * 100);

        document.getElementById(item.id + "bar").style.width = rate + "%";
        document.getElementById(item.id + "barlabel").textContent = rate + "%";
    });
}

function displayachievements() {
    const list = document.getElementById("achievmentlist");
    const progress = document.getElementById("achievmentprogress");

    list.innerHTML = "";

    achievements.forEach(achievment => {
        const unlocked = unlockedachievment.includes(achievment.id);

        const item = document.createElement("div");
        item.className = unlocked ? "achievement" : "achievement locked";

        const progressdata = getachievmentprogress(achievment.id);

        const current = Math.min(progressdata.current, progressdata.target);

        //"0 ? 0 : ..."
        const percentage = progressdata.target === 0 ? 0 : (current / progressdata.target) * 100;

        item.innerHTML = `
            <strong>${unlocked ? "UNLOCKED" : "LOCKED"}</strong>

            <h3>${achievment.name}</h3>
            
            <p>${achievment.description}</p>

            <p class="achievmentprogresstext">
                ${unlocked ? "completed" : `${current} / ${progressdata.target} ${progressdata.label}`}
            </p>

            <div class="individualprogresstrack">
                <div class="individualprogressbar" style="width: ${percentage}%"></div>
            </div>
        `;
        
        list.appendChild(item);
    });

    const unlockedcount = unlockedachievment.length;
    const totalcount = achievements.length;

    progress.textContent = `${unlockedcount} / ${totalcount} unlocked`;

    // guard division by zero 
    const percentage = totalcount === 0 ? 0 : (unlockedcount / totalcount) * 100;

    document.getElementById("achievmentprogressbar").style.width = percentage + "%";
}

function unlockachievement(id) {
    if (unlockedachievment.includes(id)) return;

    unlockedachievment.push(id);

    localStorage.setItem("unlockedachievments", JSON.stringify(unlockedachievment));

    const achievment = achievements.find(item => item.id === id);

    displayachievements();
    if (achievment) { //safe check .name
        showachievmenttoast(achievment.name);
    }
}

function checkachievment() {
    const totalwins = botmodeplayerscore + twoplayer1score;

    if (totalwins >= 1) {
        unlockachievement("firstwin");
    }

    if (totalwins >= 3) {
        unlockachievement("threewins");
    }

    if (bestplayerstreak >= 5) {
        unlockachievement("fivestreak");
    }
}

//completed the cut-off 
function showachievmenttoast(name) {
    const toast = document.getElementById("achievmenttoast");
    const toastname = document.getElementById("achievmenttoastname");

    toastname.textContent = name;
    toast.classList.remove("hidden");

    clearTimeout(achievementtoasttimer);

    achievementtoasttimer = setTimeout(() => {
        toast.classList.add("hidden");
    }, 3000);
}

function getachievmentprogress(id) {
    const totalwin = botmodeplayerscore + twoplayer1score;

    const progressdata = {
        firstwin: {current: totalwin, target: 1, label: "wins"},
        threewins: {current: totalwin, target: 3, label: "wins"},
        fivestreak: {current: bestplayerstreak, target: 5, label: "bestwinstreak"}
    };

    return progressdata[id];
}

createboard();
startcountdown();
updatescoreboard();
updatemodestatistic();
updatedifficultystatistic();
displaysavedhistory();
updatestatistics();
updateavatar();
updateboardinfo();
updatewinratechart();
updatedifficultyperformance();
displayachievements();
startreplay();
document.getElementById("playername").value = playername;
document.getElementById("player2name").value = player2name;
const savedtheme = localStorage.getItem("gametheme") || "default";
document.getElementById("themeselector").value = savedtheme;
document.body.className = savedtheme;