
import { CONFIG } from "./data.js";
import { Simulation } from "./simulation.js";

const canvas = document.getElementById("world-canvas");
const ctx = canvas.getContext("2d");

const simulation = new Simulation();

let running = false;
let paused = false;
let speedIndex = 0;
let lastUpdate = 0;
let lastStatsUpdate = 0;
let lastEventCount = -1;
let timeAccumulator = 0;

const speeds = [1, 2, 4, 8, 16, 32, 64];

const elements = {
    start: document.getElementById("start-button"),
    pause: document.getElementById("pause-button"),
    speed: document.getElementById("speed-button"),
    finish: document.getElementById("finish-button"),
    newWorld: document.getElementById("new-world-button"),
    restart: document.getElementById("restart-button"),
    fullscreen: document.getElementById("fullscreen-button"),

    welcome: document.getElementById("welcome-overlay"),
    ended: document.getElementById("ended-overlay"),
    endMessage: document.getElementById("end-message"),

    status: document.getElementById("status-text"),
    description: document.getElementById("world-description"),
    coordinates: document.getElementById("world-coordinates"),

    population: document.getElementById("population-stat"),
    year: document.getElementById("year-stat"),
    food: document.getElementById("food-stat"),
    wood: document.getElementById("wood-stat"),
    stone: document.getElementById("stone-stat"),
    houses: document.getElementById("houses-stat"),
    births: document.getElementById("births-stat"),
    deaths: document.getElementById("deaths-stat"),
    females: document.getElementById("females-stat"),
    males: document.getElementById("males-stat"),
    maxPopulation: document.getElementById("max-population-stat"),

    initialPopulation: document.getElementById("initial-population"),
    maximumPopulation: document.getElementById("maximum-population"),
    genderRatio: document.getElementById("gender-ratio"),
    difficulty: document.getElementById("difficulty"),
    reproduction: document.getElementById("reproduction"),
    resources: document.getElementById("resources"),
    waterSources: document.getElementById("water-sources"),

    log: document.getElementById("event-log")
};

function readWorldSettings() {
    const initialPopulation = Number(elements.initialPopulation.value);
    const maximumPopulation = Number(elements.maximumPopulation.value);

    if (
        !Number.isInteger(initialPopulation) ||
        initialPopulation < 2 ||
        initialPopulation > 100
    ) {
        alert("A população inicial precisa ser um número entre 2 e 100.");
        elements.initialPopulation.focus();
        return null;
    }

    if (
        !Number.isInteger(maximumPopulation) ||
        maximumPopulation < 2 ||
        maximumPopulation > 100
    ) {
        alert("O limite populacional precisa ser um número entre 2 e 100.");
        elements.maximumPopulation.focus();
        return null;
    }

    if (maximumPopulation < initialPopulation) {
        alert("O limite máximo não pode ser menor que a população inicial.");
        elements.maximumPopulation.focus();
        return null;
    }

    return {
        initialPopulation,
        maximumPopulation,
        genderRatio: elements.genderRatio.value,
        difficulty: elements.difficulty.value,
        reproduction: elements.reproduction.value,
        resources: elements.resources.value,
        waterSources: Number(elements.waterSources.value)
    };
}

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(rect.width * pixelRatio);
    canvas.height = Math.floor(rect.height * pixelRatio);

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    drawWorld();
}

function getMapLayout() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    const tileSize = Math.min(
        width / simulation.width,
        height / simulation.height
    );

    const mapWidth = tileSize * simulation.width;
    const mapHeight = tileSize * simulation.height;

    return {
        tileSize,
        offsetX: (width - mapWidth) / 2,
        offsetY: (height - mapHeight) / 2
    };
}

function drawWorld() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    if (!width || !height) return;

    ctx.clearRect(0, 0, width, height);

    const layout = getMapLayout();

    drawTerrain(layout);
    drawWater(layout);
    drawResources(layout);
    drawHouses(layout);
    drawInhabitants(layout);
}

function drawTerrain(layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const colors = CONFIG.graphics.grassColors;

    for (let y = 0; y < simulation.height; y++) {
        for (let x = 0; x < simulation.width; x++) {
            const index = (x * 17 + y * 31 + x * y) % colors.length;

            ctx.fillStyle = colors[index];

            ctx.fillRect(
                offsetX + x * tileSize,
                offsetY + y * tileSize,
                tileSize + 0.5,
                tileSize + 0.5
            );

            if ((x * 7 + y * 13) % 23 === 0) {
                ctx.fillStyle = "#ffffff12";

                ctx.fillRect(
                    offsetX + x * tileSize + tileSize * 0.3,
                    offsetY + y * tileSize + tileSize * 0.3,
                    Math.max(1, tileSize * 0.08),
                    Math.max(1, tileSize * 0.08)
                );
            }
        }
    }
}

function drawWater(layout) {
    const { tileSize, offsetX, offsetY } = layout;

    for (const source of simulation.waterSources) {
        const x = offsetX + source.x * tileSize;
        const y = offsetY + source.y * tileSize;
        const radius = source.radius * tileSize;

        ctx.fillStyle = CONFIG.graphics.waterColor;
        ctx.beginPath();

        ctx.ellipse(
            x,
            y,
            radius * 1.25,
            radius * 0.85,
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.fillStyle = "#8bc5d0";
        ctx.beginPath();

        ctx.ellipse(
            x - radius * 0.25,
            y - radius * 0.18,
            radius * 0.35,
            radius * 0.12,
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.fill();
    }
}

function drawResources(layout) {
    const { tileSize, offsetX, offsetY } = layout;

    for (const tree of simulation.trees) {
        if (!tree.alive) continue;

        const x = offsetX + tree.x * tileSize;
        const y = offsetY + tree.y * tileSize;

        ctx.fillStyle = CONFIG.graphics.treeTrunk;

        ctx.fillRect(
            x - tileSize * 0.07,
            y,
            tileSize * 0.14,
            tileSize * 0.35
        );

        ctx.fillStyle = CONFIG.graphics.treeColor;
        ctx.beginPath();
        ctx.arc(x, y - tileSize * 0.08, tileSize * 0.34, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#5f9553";
        ctx.beginPath();

        ctx.arc(
            x - tileSize * 0.10,
            y - tileSize * 0.18,
            tileSize * 0.15,
            0,
            Math.PI * 2
        );

        ctx.fill();
    }

    for (const bush of simulation.bushes) {
        if (!bush.alive) continue;

        const x = offsetX + bush.x * tileSize;
        const y = offsetY + bush.y * tileSize;

        ctx.fillStyle = CONFIG.graphics.bushColor;
        ctx.beginPath();
        ctx.arc(x, y, tileSize * 0.17, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#b9d66c";
        ctx.beginPath();

        ctx.arc(
            x + tileSize * 0.07,
            y - tileSize * 0.04,
            tileSize * 0.07,
            0,
            Math.PI * 2
        );

        ctx.fill();
    }

    for (const stone of simulation.stones) {
        if (!stone.alive) continue;

        const x = offsetX + stone.x * tileSize;
        const y = offsetY + stone.y * tileSize;
        const size = tileSize * 0.22;

        ctx.fillStyle = CONFIG.graphics.stoneColor;
        ctx.beginPath();

        ctx.moveTo(x - size, y + size * 0.45);
        ctx.lineTo(x - size * 0.65, y - size * 0.55);
        ctx.lineTo(x + size * 0.15, y - size);
        ctx.lineTo(x + size, y - size * 0.15);
        ctx.lineTo(x + size * 0.75, y + size * 0.65);

        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#d0d2d2";
        ctx.beginPath();

        ctx.moveTo(x - size * 0.45, y - size * 0.25);
        ctx.lineTo(x + size * 0.15, y - size * 0.75);
        ctx.lineTo(x + size * 0.48, y - size * 0.20);

        ctx.closePath();
        ctx.fill();
    }
}

function drawHouses(layout) {
    const { tileSize, offsetX, offsetY } = layout;

    for (const house of simulation.houses) {
        const x = offsetX + house.x * tileSize;
        const y = offsetY + house.y * tileSize;

        // Aumentado em 25% em relação ao tamanho anterior.
        const size = tileSize * 0.875;

        ctx.fillStyle = "#76543b";

        ctx.fillRect(
            x - size * 0.35,
            y - size * 0.05,
            size * 0.7,
            size * 0.55
        );

        ctx.fillStyle = CONFIG.graphics.houseColor;
        ctx.beginPath();

        ctx.moveTo(x - size * 0.48, y);
        ctx.lineTo(x, y - size * 0.55);
        ctx.lineTo(x + size * 0.48, y);

        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#4b3829";

        ctx.fillRect(
            x - size * 0.09,
            y + size * 0.18,
            size * 0.18,
            size * 0.32
        );
    }
}

function drawInhabitants(layout) {
    const { tileSize, offsetX, offsetY } = layout;

    for (const person of simulation.population) {
        const x = offsetX + person.x * tileSize;
        const y = offsetY + person.y * tileSize;

        const radius = Math.max(4, tileSize * 0.32);

        ctx.fillStyle = "#00000055";
        ctx.beginPath();

        ctx.ellipse(
            x,
            y + radius * 1.05,
            radius * 1.05,
            radius * 0.38,
            0,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.fillStyle = "#e4c29a";
        ctx.beginPath();

        ctx.arc(
            x,
            y - radius * 0.55,
            radius * 0.62,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.fillStyle = person.personality === "Explorador"
            ? "#e6bd5d"
            : person.personality === "Cooperativo"
                ? "#72b6cf"
                : person.personality === "Ambicioso"
                    ? "#c37fce"
                    : "#4779b6";

        ctx.beginPath();

        ctx.ellipse(
            x,
            y + radius * 0.52,
            radius * 0.72,
            radius * 0.95,
            0,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.fillStyle = "#403a32";
        ctx.beginPath();

        ctx.arc(
            x - radius * 0.35,
            y + radius * 1.25,
            radius * 0.20,
            0,
            Math.PI * 2
        );

        ctx.arc(
            x + radius * 0.35,
            y + radius * 1.25,
            radius * 0.20,
            0,
            Math.PI * 2
        );

        ctx.fill();

        if (tileSize >= 13) {
            ctx.fillStyle = "#ffffff";
            ctx.font = `bold ${Math.max(9, tileSize * 0.38)}px Arial`;
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";

            ctx.fillText(
                person.name.split(" ")[0],
                x,
                y - radius * 1.35
            );
        }
    }
}

function updateInterface() {
    const stats = simulation.getStats();

    elements.population.textContent = stats.population;
    elements.year.textContent = stats.year;
    elements.food.textContent = stats.food;
    elements.wood.textContent = stats.wood;
    elements.stone.textContent = stats.stone;
    elements.houses.textContent = stats.houses;
    elements.births.textContent = stats.births;
    elements.deaths.textContent = stats.deaths;
    elements.females.textContent = stats.females;
    elements.males.textContent = stats.males;
    elements.maxPopulation.textContent = stats.maximumPopulation;

    elements.coordinates.textContent =
        `Mundo: ${simulation.width} × ${simulation.height}`;

    if (simulation.events.length !== lastEventCount) {
        lastEventCount = simulation.events.length;
        renderEvents();
    }
}

function renderEvents() {
    elements.log.innerHTML = "";

    if (simulation.events.length === 0) {
        elements.log.innerHTML =
            '<p class="empty-log">Nenhum acontecimento registrado.</p>';
        return;
    }

    for (const event of simulation.events.slice(0, 35)) {
        const item = document.createElement("div");
        item.className = "event-item";

        const time = document.createElement("time");
        time.textContent = `Ano ${event.year}`;

        const message = document.createElement("span");
        message.textContent = event.message;

        item.append(time, message);
        elements.log.appendChild(item);
    }
}

function startSimulation() {
    if (running) return;

    const settings = readWorldSettings();

    if (!settings) return;

    simulation.reset(settings);

    running = true;
    paused = false;
    speedIndex = 0;

    simulation.running = true;

    timeAccumulator = 0;
    lastUpdate = performance.now();
    lastEventCount = -1;

    elements.welcome.classList.add("hidden");
    elements.ended.classList.add("hidden");

    elements.pause.disabled = false;
    elements.speed.disabled = false;
    elements.finish.disabled = false;

    elements.pause.textContent = "Ⅱ Pausar";
    elements.speed.textContent = "1x Velocidade";

    elements.status.textContent = "Simulação em andamento";
    elements.description.textContent = "Sua civilização está vivendo e evoluindo.";

    document.querySelector(".status-dot").classList.add("running");

    updateInterface();
    drawWorld();
}

function pauseSimulation() {
    if (!running) return;

    paused = !paused;
    simulation.running = !paused;

    timeAccumulator = 0;

    elements.pause.textContent = paused ? "▶ Continuar" : "Ⅱ Pausar";

    elements.status.textContent = paused
        ? "Simulação pausada"
        : "Simulação em andamento";

    document.querySelector(".status-dot").classList.toggle("running", !paused);

    drawWorld();
}

function changeSpeed() {
    speedIndex = (speedIndex + 1) % speeds.length;

    elements.speed.textContent = `${speeds[speedIndex]}x Velocidade`;
}

function finishSimulation() {
    if (!running) return;

    simulation.finish("A simulação foi finalizada pelo observador.");

    running = false;
    paused = false;
    timeAccumulator = 0;

    showEndScreen();
}

function showEndScreen() {
    elements.ended.classList.remove("hidden");

    elements.endMessage.textContent =
        simulation.endMessage || "A história desta civilização chegou ao fim.";

    elements.status.textContent = "Simulação encerrada";
    elements.description.textContent = "A história deste mundo foi concluída.";

    elements.pause.disabled = true;
    elements.speed.disabled = true;
    elements.finish.disabled = true;

    document.querySelector(".status-dot").classList.remove("running");

    updateInterface();
    drawWorld();
}

function createNewWorld() {
    simulation.reset();

    running = false;
    paused = false;
    speedIndex = 0;
    timeAccumulator = 0;

    elements.welcome.classList.remove("hidden");
    elements.ended.classList.add("hidden");

    elements.pause.disabled = true;
    elements.speed.disabled = true;
    elements.finish.disabled = true;

    elements.pause.textContent = "Ⅱ Pausar";
    elements.speed.textContent = "1x Velocidade";

    elements.status.textContent = "Configurando mundo";
    elements.description.textContent =
        "Configure as regras e crie sua civilização.";

    document.querySelector(".status-dot").classList.remove("running");

    lastEventCount = -1;

    updateInterface();
    drawWorld();
}

async function toggleFullscreen() {
    try {
        if (!document.fullscreenElement) {
            await document.documentElement.requestFullscreen();
        } else {
            await document.exitFullscreen();
        }
    } catch (error) {
        console.error("Erro ao alterar tela cheia:", error);
        alert("Não foi possível ativar a tela cheia neste navegador.");
    }
}

function updateFullscreenButton() {
    const active = Boolean(document.fullscreenElement);

    elements.fullscreen.textContent = active
        ? "⛶ Sair da tela cheia"
        : "⛶ Tela cheia";

    document.body.classList.toggle("fullscreen-active", active);

    resizeCanvas();
}

function gameLoop(timestamp) {
    let worldChanged = false;

    if (running && !paused && !simulation.finished) {
        const elapsed = Math.min(timestamp - lastUpdate, 250);
        lastUpdate = timestamp;

        const speed = speeds[speedIndex];

        timeAccumulator += elapsed * speed;

        const tickDuration = CONFIG.simulation.tickDuration;

        let steps = 0;
        const maximumStepsPerFrame = 100;

        while (
            timeAccumulator >= tickDuration &&
            steps < maximumStepsPerFrame &&
            !simulation.finished
        ) {
            simulation.update();

            timeAccumulator -= tickDuration;
            steps++;
            worldChanged = true;
        }

        if (steps > 0 && timestamp - lastStatsUpdate > 300) {
            updateInterface();
            lastStatsUpdate = timestamp;
        }

        if (simulation.finished) {
            running = false;
            showEndScreen();
            worldChanged = false;
        }
    }

    if (worldChanged) {
        drawWorld();
    }

    requestAnimationFrame(gameLoop);
}

elements.start.addEventListener("click", startSimulation);
elements.pause.addEventListener("click", pauseSimulation);
elements.speed.addEventListener("click", changeSpeed);
elements.finish.addEventListener("click", finishSimulation);
elements.newWorld.addEventListener("click", createNewWorld);
elements.restart.addEventListener("click", createNewWorld);
elements.fullscreen.addEventListener("click", toggleFullscreen);

document.addEventListener("fullscreenchange", updateFullscreenButton);
window.addEventListener("resize", resizeCanvas);

if ("ResizeObserver" in window) {
    const resizeObserver = new ResizeObserver(() => {
        resizeCanvas();
    });

    resizeObserver.observe(canvas.parentElement);
}

updateInterface();
resizeCanvas();
requestAnimationFrame(gameLoop);
