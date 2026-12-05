
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

let state = "menu";
let level = 1;
let score = 0;
let highScore = 0;
try {
    highScore = Number(localStorage.getItem("magnetHighScore")) || 0;
} catch {
    // Keep the game playable when browser storage is unavailable.
}
let elapsed = 0;
let distance = 0;
let soundOn = true;
try {
    soundOn = localStorage.getItem("magnetSound") !== "off";
} catch {
    // Sound remains enabled if browser storage is unavailable.
}
let lastFrame = 0;
let animationTime = 0;
let audio = null;

const FINISH_DISTANCE = 2200;

let car;
let obstacles = [];
let gates = [];
let particles = [];
let keys = {};
let pointerX = null;

$("highScore").textContent = String(highScore).padStart(4, "0");
$("soundButton").textContent = soundOn ? "🔊 SOUND ON" : "🔇 SOUND OFF";
$("soundButton").setAttribute("aria-pressed", String(soundOn));

function resetGame() {
    level = 1;
    score = 0;
    elapsed = 0;
    distance = 0;
    animationTime = 0;
    keys = {};
    pointerX = null;
    car = {
        x: 380,
        y: 395,
        width: 40,
        height: 65,
        speed: 330
    };

    obstacles = [];
    gates = [];
    particles = [];

    for (let i = 0; i < 5; i++) {
        obstacles.push({
            x: 250 + Math.random() * 260,
            y: -100 - i * 180,
            width: 38,
            height: 42,
            speed: 0,
            phase: Math.random() * 6
        });
    }

    for (let i = 0; i < 3; i++) {
        gates.push({
            x: 300 + Math.random() * 200,
            y: -250 - i * 650,
            width: 180,
            passed: false
        });
    }

    $("score").textContent = "0000";
    $("timer").textContent = "00:00";
    $("level").textContent = "01 / 02";
    $("highScore").style.color = "";
    updateHighScore();
}

function updateHighScore() {
    if (score > highScore) {
        highScore = score;
        $("highScore").style.color = "#facc15";
        try {
            localStorage.setItem("magnetHighScore", highScore);
        } catch {
            // The current session score still works without storage.
        }
    }

    $("highScore").textContent = String(highScore).padStart(4, "0");
}

function showOverlay(icon, title, message, buttonText) {
    $("overlay").classList.remove("hidden");
    $("overlayIcon").textContent = icon;
    $("overlayTitle").textContent = title;
    $("overlayMessage").textContent = message;
    $("mainButton").textContent = buttonText;
}

function hideOverlay() {
    $("overlay").classList.add("hidden");
}

function startGame() {
    resetGame();
    state = "playing";
    hideOverlay();
    $("status").textContent = "RACING";
    $("status").style.color = "";
    $("pauseButton").textContent = "Ⅱ PAUSE";
}

function pauseGame() {
    if (state === "playing") {
        state = "paused";
        $("status").textContent = "PAUSED";
        $("status").style.color = "#facc15";
        $("pauseButton").textContent = "▶ RESUME";
        showOverlay("⏸️", "GAME PAUSED", "Take a break. Your progress is safe.", "RESUME");
    } else if (state === "paused") {
        state = "playing";
        hideOverlay();
        $("status").textContent = "RACING";
        $("status").style.color = "";
        $("pauseButton").textContent = "Ⅱ PAUSE";
    }
}

function finishGame(won) {
    state = won ? "won" : "over";
    updateHighScore();
    $("status").textContent = won ? "COMPLETED" : "GAME OVER";
    $("status").style.color = won ? "" : "#fb7185";
    $("pauseButton").textContent = "Ⅱ PAUSE";

    if (won) {
        playSound(880);
        showOverlay("🏆", "YOU WIN!", "Amazing! Final score: " + score, "PLAY AGAIN");
    } else {
        showOverlay("💥", "GAME OVER", "Final score: " + score, "PLAY AGAIN");
    }

    $("menuButton").classList.remove("hidden");
}

function goToMenu() {
    state = "menu";
    $("status").textContent = "READY";
    $("status").style.color = "";
    $("pauseButton").textContent = "Ⅱ PAUSE";
    $("menuButton").classList.add("hidden");
    showOverlay("🏎️", "MAGNET RACER", "Enter the neon racing world!", "START GAME");
}

function nextLevel() {
    level = 2;
    $("level").textContent = "02 / 02";

    obstacles = [];
    gates = [];

    for (let i = 0; i < 7; i++) {
        obstacles.push({
            x: 250 + Math.random() * 260,
            y: -100 - i * 150,
            width: 40,
            height: 42,
            speed: 65,
            phase: Math.random() * 6
        });
    }

    for (let i = 0; i < 4; i++) {
        gates.push({
            x: 300 + Math.random() * 200,
            y: -250 - i * 550,
            width: 180,
            passed: false
        });
    }
}

function playSound(frequency = 440) {
    if (!soundOn) return;

    try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state === "suspended") audio.resume();

        const oscillator = audio.createOscillator();
        const gain = audio.createGain();

        oscillator.frequency.value = frequency;
        gain.gain.value = 0.045;

        oscillator.connect(gain);
        gain.connect(audio.destination);

        oscillator.start();
        oscillator.stop(audio.currentTime + 0.12);
    } catch (e) {
        // Audio is optional.
    }
}

function drawBackground(dt) {
    ctx.fillStyle = "#080e20";
    ctx.fillRect(0, 0, 800, 500);

    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 1;

    const offset = animationTime % 40;

    for (let x = 0; x < 800; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 500);
        ctx.stroke();
    }

    for (let y = -40 + offset; y < 500; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(800, y);
        ctx.stroke();
    }
}

function drawRoad() {
    ctx.fillStyle = "#243247";
    ctx.fillRect(220, 0, 360, 500);

    ctx.shadowBlur = 15;
    ctx.shadowColor = "#38bdf8";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 5;
    ctx.strokeRect(220, 0, 360, 500);
    ctx.shadowBlur = 0;

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3;
    ctx.setLineDash([25, 22]);

    const offset = animationTime % 47;

    ctx.beginPath();
    ctx.moveTo(400, -50 + offset);
    ctx.lineTo(400, 550);
    ctx.stroke();

    ctx.setLineDash([]);
}

function drawCar() {
    ctx.save();

    ctx.shadowBlur = 22;
    ctx.shadowColor = "#f43f5e";

    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.roundRect(car.x, car.y, car.width, car.height, 10);
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.roundRect(car.x + 6, car.y + 12, 28, 20, 5);
    ctx.fill();

    ctx.fillStyle = "#172033";
    ctx.fillRect(car.x - 5, car.y + 12, 5, 16);
    ctx.fillRect(car.x + 40, car.y + 12, 5, 16);
    ctx.fillRect(car.x - 5, car.y + 42, 5, 16);
    ctx.fillRect(car.x + 40, car.y + 42, 5, 16);

    ctx.fillStyle = "#fde68a";
    ctx.fillRect(car.x + 5, car.y + 2, 9, 5);
    ctx.fillRect(car.x + 26, car.y + 2, 9, 5);

    ctx.restore();
}

function drawGate(gate) {
    ctx.save();
    ctx.shadowBlur = 20;
    ctx.shadowColor = "#c084fc";
    ctx.strokeStyle = "#c084fc";
    ctx.lineWidth = 8;

    ctx.strokeRect(gate.x - gate.width / 2, gate.y, gate.width, 10);

    ctx.restore();

    ctx.fillStyle = "#e9d5ff";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText("⚡ MAGNETIC GATE", gate.x, gate.y - 10);
}

function drawObstacles() {
    obstacles.forEach(o => {
        ctx.save();
        ctx.shadowBlur = 12;
        ctx.shadowColor = "#facc15";
        ctx.fillStyle = "#facc15";
        ctx.fillRect(o.x, o.y, o.width, o.height);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(o.x + 7, o.y + 7, o.width - 14, o.height - 14);
        ctx.restore();
    });
}

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
}

function drawSpeedTrail() {
    if (!car || state !== "playing") return;

    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(animationTime * 0.5) * 0.15;
    ctx.strokeStyle = "#38bdf8";
    ctx.shadowBlur = 12;
    ctx.shadowColor = "#38bdf8";
    ctx.lineWidth = 3;

    [10, 30].forEach(offset => {
        ctx.beginPath();
        ctx.moveTo(car.x + offset, car.y + car.height + 5);
        ctx.lineTo(car.x + offset, Math.min(500, car.y + car.height + 30));
        ctx.stroke();
    });

    ctx.restore();
}

function addParticles(x, y, color) {
    for (let i = 0; i < 12; i++) {
        particles.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 180,
            vy: (Math.random() - 0.5) * 180,
            life: 1,
            color
        });
    }
}

function collides(a, b) {
    return (
        a.x + 5 < b.x + b.width &&
        a.x + a.width - 5 > b.x &&
        a.y + 5 < b.y + b.height &&
        a.y + a.height - 5 > b.y
    );
}

function update(dt) {
    if (state !== "playing") return;

    elapsed += dt;
    const speed = level === 1 ? 245 : 295;
    distance += speed * dt;

    if (keys.ArrowLeft || keys.a) car.x -= car.speed * dt;
    if (keys.ArrowRight || keys.d) car.x += car.speed * dt;

    if (pointerX !== null) {
        car.x += (pointerX - car.width / 2 - car.x) * Math.min(1, dt * 12);
    }

    car.x = Math.max(228, Math.min(532, car.x));

    obstacles.forEach(o => {
        o.y += (speed + o.speed) * dt;

        if (level === 2) {
            o.x += Math.sin(animationTime * 2 + o.phase) * 65 * dt;
            o.x = Math.max(235, Math.min(525, o.x));
        }

        if (o.y > 520) {
            o.y = -70;
            o.x = 240 + Math.random() * 270;
            score += 10;
            playSound(600);
        }

        if (collides(car, o)) {
            addParticles(car.x + 20, car.y + 30, "#fb7185");
            playSound(120);
            finishGame(false);
        }
    });

    gates.forEach(g => {
        g.y += speed * dt;

        // Magnetic attraction
        if (Math.abs(g.y - car.y) < 95) {
            const difference = g.x - (car.x + car.width / 2);
            car.x += difference * 0.65 * dt;
            car.x = Math.max(228, Math.min(532, car.x));
        }

        if (!g.passed && g.y > car.y + car.height) {
            g.passed = true;
            score += 100;
            addParticles(g.x, car.y, "#c084fc");
            playSound(850);
        }
    });

    particles.forEach(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 1.8;
    });

    particles = particles.filter(p => p.life > 0);

    if (level === 1 && distance >= FINISH_DISTANCE) {
        nextLevel();
    }

    if (level === 2 && distance >= FINISH_DISTANCE * 2) {
        score += 500;
        finishGame(true);
    }

    updateHighScore();

    if (state === "playing") {
        const levelDistance = level === 1 ? distance : distance - FINISH_DISTANCE;
        const progress = Math.min(100, Math.floor(levelDistance / FINISH_DISTANCE * 100));
        const progressLabel = "RACING " + progress + "%";
        if ($("status").textContent !== progressLabel) {
            $("status").textContent = progressLabel;
        }
    }
    $("score").textContent = String(score).padStart(4, "0");
    $("timer").textContent =
        String(Math.floor(elapsed / 60)).padStart(2, "0") +
        ":" +
        String(Math.floor(elapsed % 60)).padStart(2, "0");
}

function draw() {
    drawBackground();
    drawRoad();

    gates.forEach(drawGate);
    drawObstacles();
    drawParticles();
    drawSpeedTrail();

    if (car) drawCar();

    if (state === "playing") {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 14px Arial";
        ctx.textAlign = "left";
        ctx.fillText("LEVEL " + level, 25, 35);
    }
}

function loop(timestamp) {
    const dt = lastFrame
        ? Math.min((timestamp - lastFrame) / 1000, 0.04)
        : 0;

    lastFrame = timestamp;
    animationTime += dt * 60;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

// Keyboard input
document.addEventListener("keydown", e => {
    if (e.key.toLowerCase() === "r" && !e.repeat && !e.target.closest("button")) {
        startGame();
        return;
    }
    if (e.key === "Enter" && !e.repeat && !e.target.closest("button") && state !== "playing") {
        e.preventDefault();
        if (state === "paused") {
            pauseGame();
        } else {
            startGame();
        }
        return;
    }
    if (e.code === "Space" && !e.repeat && !e.target.closest("button")) {
        e.preventDefault();
        pauseGame();
        return;
    }
    if (["p", "escape"].includes(e.key.toLowerCase()) && !e.repeat) {
        pauseGame();
        return;
    }
    if (e.key.toLowerCase() === "m" && !e.repeat && !e.target.closest("button")) {
        $("soundButton").click();
        return;
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) {
        e.preventDefault();
    }
    keys[e.key] = true;
});

document.addEventListener("keyup", e => {
    keys[e.key] = false;
});

window.addEventListener("blur", () => {
    if (state === "playing") {
        keys = {};
        pointerX = null;
        pauseGame();
    }
});

document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") {
        keys = {};
        pointerX = null;
        pauseGame();
    }
});

// Touch and mouse controls
function setPointer(e) {
    const rect = canvas.getBoundingClientRect();
    pointerX = (e.clientX - rect.left) * canvas.width / rect.width;
}

canvas.addEventListener("pointerdown", e => {
    canvas.setPointerCapture(e.pointerId);
    setPointer(e);
});

canvas.addEventListener("pointermove", e => {
    if (e.buttons || e.pointerType === "touch") {
        setPointer(e);
    }
});

canvas.addEventListener("pointerup", () => {
    pointerX = null;
});

canvas.addEventListener("pointercancel", () => {
    pointerX = null;
});

// Buttons
$("mainButton").addEventListener("click", () => {
    if (state === "paused") {
        pauseGame();
    } else {
        startGame();
    }
});

$("pauseButton").addEventListener("click", () => {
    if (state === "playing" || state === "paused") {
        pauseGame();
    }
});

$("restartButton").addEventListener("click", () => {
    startGame();
});

$("menuButton").addEventListener("click", () => {
    goToMenu();
});

$("soundButton").addEventListener("click", () => {
    soundOn = !soundOn;
    $("soundButton").textContent = soundOn ? "🔊 SOUND ON" : "🔇 SOUND OFF";
    $("soundButton").setAttribute("aria-pressed", String(soundOn));
    try {
        localStorage.setItem("magnetSound", soundOn ? "on" : "off");
    } catch {
        // The sound toggle still works for this session.
    }
});

// Initial screen
resetGame();
goToMenu();
requestAnimationFrame(loop);
