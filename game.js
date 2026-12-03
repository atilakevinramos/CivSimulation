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
let lastEventTime = null;
let lastFactionSignature = "";
let timeAccumulator = 0;

let terrainCanvas = document.createElement("canvas");
let terrainCtx = terrainCanvas.getContext("2d");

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

    groups: document.getElementById("groups-stat"),
    factions: document.getElementById("factions-stat"),
    factionList: document.getElementById("faction-list"),

    initialPopulation: document.getElementById("initial-population"),
    maximumPopulation: document.getElementById("maximum-population"),
    genderRatio: document.getElementById("gender-ratio"),
    difficulty: document.getElementById("difficulty"),
    reproduction: document.getElementById("reproduction"),
    resources: document.getElementById("resources"),
    waterSources: document.getElementById("water-sources"),

    log: document.getElementById("event-log")
};

// -----------------------------------------------------
// CONFIGURAÇÕES DO MUNDO
// -----------------------------------------------------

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

// -----------------------------------------------------
// TAMANHO E POSICIONAMENTO DO MAPA
// -----------------------------------------------------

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

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(rect.width * pixelRatio);
    canvas.height = Math.floor(rect.height * pixelRatio);

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    // A camada do terreno é criada separadamente.
    terrainCanvas.width = Math.floor(rect.width);
    terrainCanvas.height = Math.floor(rect.height);

    terrainCtx = terrainCanvas.getContext("2d");

    drawTerrainCache();
    drawWorld(0);
}

// -----------------------------------------------------
// TERRENO
// -----------------------------------------------------

function drawTerrainCache() {
    const width = terrainCanvas.width;
    const height = terrainCanvas.height;

    if (!width || !height) return;

    terrainCtx.clearRect(0, 0, width, height);

    const layout = getMapLayout();
    const { tileSize, offsetX, offsetY } = layout;
    const colors = CONFIG.graphics.grassColors;

    for (let y = 0; y < simulation.height; y++) {
        for (let x = 0; x < simulation.width; x++) {
            const index = (x * 17 + y * 31 + x * y) % colors.length;

            const px = offsetX + x * tileSize;
            const py = offsetY + y * tileSize;

            terrainCtx.fillStyle = colors[index];

            terrainCtx.fillRect(
                px,
                py,
                tileSize + 0.5,
                tileSize + 0.5
            );

            // Pequenas manchas de vegetação.
            if ((x * 7 + y * 13) % 23 === 0) {
                terrainCtx.fillStyle = "#ffffff12";

                terrainCtx.beginPath();
                terrainCtx.arc(
                    px + tileSize * 0.3,
                    py + tileSize * 0.3,
                    Math.max(1, tileSize * 0.08),
                    0,
                    Math.PI * 2
                );
                terrainCtx.fill();
            }

            // Detalhes discretos no chão.
            if ((x * 19 + y * 11) % 37 === 0) {
                terrainCtx.fillStyle = "#263f2a35";
                terrainCtx.fillRect(
                    px + tileSize * 0.65,
                    py + tileSize * 0.7,
                    Math.max(1, tileSize * 0.12),
                    Math.max(1, tileSize * 0.06)
                );
            }
        }
    }
}

// -----------------------------------------------------
// DESENHO GERAL
// -----------------------------------------------------

function drawWorld(interpolation = 0) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    if (!width || !height) return;

    ctx.clearRect(0, 0, width, height);

    // O terreno não precisa ser redesenhado a cada quadro.
    if (terrainCanvas.width > 0) {
        ctx.drawImage(terrainCanvas, 0, 0);
    }

    const layout = getMapLayout();

    drawWater(layout);
    drawResources(layout);
    drawHouses(layout);
    drawInhabitants(layout, interpolation);
}

// -----------------------------------------------------
// ÁGUA
// -----------------------------------------------------

function drawWater(layout) {
    const { tileSize, offsetX, offsetY } = layout;

    for (const source of simulation.waterSources) {
        const x = offsetX + source.x * tileSize;
        const y = offsetY + source.y * tileSize;
        const radius = source.radius * tileSize;

        ctx.save();

        ctx.shadowColor = "#1b536d88";
        ctx.shadowBlur = tileSize * 0.35;

        const waterGradient = ctx.createRadialGradient(
            x - radius * 0.3,
            y - radius * 0.3,
            radius * 0.1,
            x,
            y,
            radius * 1.4
        );

        waterGradient.addColorStop(0, "#77b8c5");
        waterGradient.addColorStop(0.5, CONFIG.graphics.waterColor);
        waterGradient.addColorStop(1, "#315d70");

        ctx.fillStyle = waterGradient;
        ctx.beginPath();

        ctx.ellipse(
            x,
            y,
            radius * 1.3,
            radius * 0.9,
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.shadowBlur = 0;

        ctx.strokeStyle = "#a4d9df88";
        ctx.lineWidth = Math.max(1, tileSize * 0.035);

        ctx.beginPath();
        ctx.ellipse(
            x,
            y,
            radius * 0.85,
            radius * 0.55,
            -0.2,
            0,
            Math.PI * 2
        );
        ctx.stroke();

        ctx.fillStyle = "#d0f1ed88";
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

        ctx.restore();
    }
}

// -----------------------------------------------------
// RECURSOS
// -----------------------------------------------------

function drawResources(layout) {
    const { tileSize, offsetX, offsetY } = layout;

    // Árvores.
    for (const tree of simulation.trees) {
        if (!tree.alive) continue;

        const x = offsetX + tree.x * tileSize;
        const y = offsetY + tree.y * tileSize;

        ctx.save();

        ctx.fillStyle = "#00000025";
        ctx.beginPath();
        ctx.ellipse(
            x,
            y + tileSize * 0.17,
            tileSize * 0.34,
            tileSize * 0.13,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = CONFIG.graphics.treeTrunk;
        ctx.fillRect(
            x - tileSize * 0.07,
            y - tileSize * 0.02,
            tileSize * 0.14,
            tileSize * 0.38
        );

        ctx.fillStyle = "#1e482b";
        ctx.beginPath();
        ctx.arc(
            x,
            y - tileSize * 0.08,
            tileSize * 0.37,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = CONFIG.graphics.treeColor;
        ctx.beginPath();
        ctx.arc(
            x - tileSize * 0.04,
            y - tileSize * 0.14,
            tileSize * 0.31,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = "#6a9b56";
        ctx.beginPath();
        ctx.arc(
            x - tileSize * 0.13,
            y - tileSize * 0.22,
            tileSize * 0.14,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.restore();
    }

    // Arbustos.
    for (const bush of simulation.bushes) {
        if (!bush.alive) continue;

        const x = offsetX + bush.x * tileSize;
        const y = offsetY + bush.y * tileSize;

        ctx.save();

        ctx.fillStyle = "#00000022";
        ctx.beginPath();
        ctx.ellipse(
            x,
            y + tileSize * 0.12,
            tileSize * 0.22,
            tileSize * 0.09,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = "#66833b";
        ctx.beginPath();
        ctx.arc(x, y, tileSize * 0.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = CONFIG.graphics.bushColor;
        ctx.beginPath();
        ctx.arc(
            x - tileSize * 0.04,
            y - tileSize * 0.04,
            tileSize * 0.14,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = "#c7dc79";
        ctx.beginPath();
        ctx.arc(
            x + tileSize * 0.06,
            y - tileSize * 0.07,
            tileSize * 0.055,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.restore();
    }

    // Pedras.
    for (const stone of simulation.stones) {
        if (!stone.alive) continue;

        const x = offsetX + stone.x * tileSize;
        const y = offsetY + stone.y * tileSize;
        const size = tileSize * 0.22;

        ctx.save();

        ctx.fillStyle = "#00000030";
        ctx.beginPath();
        ctx.ellipse(
            x,
            y + size * 0.55,
            size * 1.15,
            size * 0.4,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = "#747d7d";
        ctx.beginPath();

        ctx.moveTo(x - size, y + size * 0.45);
        ctx.lineTo(x - size * 0.65, y - size * 0.55);
        ctx.lineTo(x + size * 0.15, y - size);
        ctx.lineTo(x + size, y - size * 0.15);
        ctx.lineTo(x + size * 0.75, y + size * 0.65);

        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = CONFIG.graphics.stoneColor;
        ctx.beginPath();

        ctx.moveTo(x - size * 0.45, y - size * 0.25);
        ctx.lineTo(x + size * 0.15, y - size * 0.75);
        ctx.lineTo(x + size * 0.48, y - size * 0.20);

        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }
}

// -----------------------------------------------------
// CASAS
// -----------------------------------------------------

function drawHouses(layout) {
    const { tileSize, offsetX, offsetY } = layout;

    for (const house of simulation.houses) {
        const x = offsetX + house.x * tileSize;
        const y = offsetY + house.y * tileSize;

        // 10% maior que o tamanho usado na versão anterior.
        const size = tileSize * 0.9625;

        ctx.save();

        // Sombra da construção.
        ctx.fillStyle = "#00000035";
        ctx.beginPath();
        ctx.ellipse(
            x,
            y + size * 0.35,
            size * 0.55,
            size * 0.18,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // Paredes.
        const wallGradient = ctx.createLinearGradient(
            x - size * 0.35,
            y,
            x + size * 0.35,
            y
        );

        wallGradient.addColorStop(0, "#806044");
        wallGradient.addColorStop(0.5, "#b58b5c");
        wallGradient.addColorStop(1, "#78543c");

        ctx.fillStyle = wallGradient;
        ctx.fillRect(
            x - size * 0.36,
            y - size * 0.05,
            size * 0.72,
            size * 0.53
        );

        // Telhado.
        ctx.fillStyle = "#754c35";
        ctx.beginPath();

        ctx.moveTo(x - size * 0.53, y);
        ctx.lineTo(x, y - size * 0.61);
        ctx.lineTo(x + size * 0.53, y);

        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = CONFIG.graphics.houseColor;
        ctx.beginPath();

        ctx.moveTo(x - size * 0.44, y - size * 0.02);
        ctx.lineTo(x, y - size * 0.53);
        ctx.lineTo(x + size * 0.44, y - size * 0.02);

        ctx.closePath();
        ctx.fill();

        // Porta.
        ctx.fillStyle = "#493326";
        ctx.fillRect(
            x - size * 0.09,
            y + size * 0.18,
            size * 0.18,
            size * 0.30
        );

        // Janela.
        ctx.fillStyle = "#e5c77d";
        ctx.fillRect(
            x + size * 0.19,
            y + size * 0.10,
            size * 0.10,
            size * 0.10
        );

        ctx.strokeStyle = "#674a34";
        ctx.lineWidth = Math.max(1, size * 0.025);
        ctx.strokeRect(
            x + size * 0.19,
            y + size * 0.10,
            size * 0.10,
            size * 0.10
        );

        ctx.restore();
    }
}

// -----------------------------------------------------
// HABITANTES E FACÇÕES
// -----------------------------------------------------

function drawInhabitants(layout, interpolation = 0) {
    const { tileSize, offsetX, offsetY } = layout;

    const factionById = new Map();

    for (const faction of simulation.factions) {
        factionById.set(faction.id, faction);
    }

    for (const person of simulation.population) {
        const alpha = Math.max(0, Math.min(1, interpolation));

        const renderX =
            person.prevX + (person.x - person.prevX) * alpha;

        const renderY =
            person.prevY + (person.y - person.prevY) * alpha;

        const x = offsetX + renderX * tileSize;
        const y = offsetY + renderY * tileSize;

        const radius = Math.max(4, tileSize * 0.32);

        const faction = factionById.get(person.factionId);

        ctx.save();

        // Sombra no chão.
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

        // Identificação visual da facção.
        if (faction) {
            ctx.strokeStyle = faction.color;
            ctx.lineWidth = Math.max(2, tileSize * 0.09);

            ctx.beginPath();
            ctx.arc(
                x,
                y + radius * 0.35,
                radius * 1.15,
                0,
                Math.PI * 2
            );
            ctx.stroke();
        }

        // Cabeça.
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

        // Corpo.
        let bodyColor = "#4779b6";

        if (person.personality === "Explorador") {
            bodyColor = "#e6bd5d";
        } else if (person.personality === "Cooperativo") {
            bodyColor = "#72b6cf";
        } else if (person.personality === "Ambicioso") {
            bodyColor = "#c37fce";
        }

        ctx.fillStyle = bodyColor;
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

        // Pernas.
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

        // Pequeno indicador de grupo.
        if (faction && tileSize >= 10) {
            ctx.fillStyle = faction.color;
            ctx.beginPath();
            ctx.arc(
                x + radius * 0.72,
                y - radius * 0.75,
                Math.max(2, tileSize * 0.10),
                0,
                Math.PI * 2
            );
            ctx.fill();
        }

        // Nome do habitante.
        if (tileSize >= 13) {
            ctx.fillStyle = "#ffffff";
            ctx.font = `bold ${Math.max(9, tileSize * 0.38)}px Arial`;
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";

            ctx.shadowColor = "#000000";
            ctx.shadowBlur = 3;

            ctx.fillText(
                person.name.split(" ")[0],
                x,
                y - radius * 1.35
            );
        }

        ctx.restore();
    }
}

// -----------------------------------------------------
// INTERFACE
// -----------------------------------------------------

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

    elements.groups.textContent = stats.groups;
    elements.factions.textContent = stats.factions;

    elements.coordinates.textContent =
        `Mundo: ${simulation.width} × ${simulation.height}`;

    const newestEvent = simulation.events[0]?.time ?? null;

    if (newestEvent !== lastEventTime) {
        lastEventTime = newestEvent;
        renderEvents();
    }

    const factionSignature = simulation.factions
        .map(faction =>
            `${faction.id}-${faction.members.length}-${faction.type}`
        )
        .join("|");

    if (factionSignature !== lastFactionSignature) {
        lastFactionSignature = factionSignature;
        renderFactions();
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

function renderFactions() {
    elements.factionList.innerHTML = "";

    if (simulation.factions.length === 0) {
        elements.factionList.innerHTML =
            '<p class="empty-log">Ainda não existem grupos. Os habitantes poderão se unir conforme convivem no mundo.</p>';
        return;
    }

    const orderedFactions = [...simulation.factions].sort(
        (a, b) => b.members.length - a.members.length
    );

    for (const faction of orderedFactions) {
        const item = document.createElement("div");
        item.className = "faction-item";

        const color = document.createElement("span");
        color.className = "faction-color";
        color.style.backgroundColor = faction.color;

        const info = document.createElement("div");
        info.className = "faction-info";

        const name = document.createElement("span");
        name.className = "faction-name";
        name.textContent = faction.name;

        const detail = document.createElement("span");
        detail.className = "faction-detail";
        detail.textContent = `${faction.type} • Desde o ano ${faction.createdYear}`;

        const count = document.createElement("span");
        count.className = "faction-count";
        count.textContent = faction.members.length;

        info.append(name, detail);
        item.append(color, info, count);

        elements.factionList.appendChild(item);
    }
}

// -----------------------------------------------------
// INICIAR E CONTROLAR A SIMULAÇÃO
// -----------------------------------------------------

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
    lastStatsUpdate = 0;
    lastEventTime = null;
    lastFactionSignature = "";

    elements.welcome.classList.add("hidden");
    elements.ended.classList.add("hidden");

    elements.pause.disabled = false;
    elements.speed.disabled = false;
    elements.finish.disabled = false;

    elements.pause.textContent = "Ⅱ Pausar";
    elements.speed.textContent = "1x Velocidade";

    elements.status.textContent = "Simulação em andamento";
    elements.description.textContent =
        "Sua civilização está vivendo e evoluindo.";

    document.querySelector(".status-dot").classList.add("running");

    drawTerrainCache();
    updateInterface();
    drawWorld(0);
}

function pauseSimulation() {
    if (!running) return;

    paused = !paused;
    simulation.running = !paused;

    timeAccumulator = 0;
    lastUpdate = performance.now();

    elements.pause.textContent = paused
        ? "▶ Continuar"
        : "Ⅱ Pausar";

    elements.status.textContent = paused
        ? "Simulação pausada"
        : "Simulação em andamento";

    document.querySelector(".status-dot")
        .classList.toggle("running", !paused);

    drawWorld(0);
}

function changeSpeed() {
    speedIndex = (speedIndex + 1) % speeds.length;

    elements.speed.textContent =
        `${speeds[speedIndex]}x Velocidade`;
}

function finishSimulation() {
    if (!running) return;

    simulation.finish(
        "A simulação foi finalizada pelo observador."
    );

    running = false;
    paused = false;
    timeAccumulator = 0;

    showEndScreen();
}

function showEndScreen() {
    elements.ended.classList.remove("hidden");

    elements.endMessage.textContent =
        simulation.endMessage
        || "A história desta civilização chegou ao fim.";

    elements.status.textContent = "Simulação encerrada";
    elements.description.textContent =
        "A história deste mundo foi concluída.";

    elements.pause.disabled = true;
    elements.speed.disabled = true;
    elements.finish.disabled = true;

    document.querySelector(".status-dot")
        .classList.remove("running");

    updateInterface();
    drawWorld(0);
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

    document.querySelector(".status-dot")
        .classList.remove("running");

    lastEventTime = null;
    lastFactionSignature = "";

    drawTerrainCache();
    updateInterface();
    drawWorld(0);
}

// -----------------------------------------------------
// TELA CHEIA
// -----------------------------------------------------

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

// -----------------------------------------------------
// LOOP PRINCIPAL
// -----------------------------------------------------

function gameLoop(timestamp) {
    if (running && !paused && !simulation.finished) {
        const elapsed = Math.min(timestamp - lastUpdate, 250);
        lastUpdate = timestamp;

        const speed = speeds[speedIndex];

        timeAccumulator += elapsed * speed;

        const tickDuration = CONFIG.simulation.tickDuration;

        let steps = 0;

        // Limita a quantidade de atualizações por quadro
        // para evitar que o navegador fique preso em velocidades altas.
        const maximumStepsPerFrame = 120;

        while (
            timeAccumulator >= tickDuration &&
            steps < maximumStepsPerFrame &&
            !simulation.finished
        ) {
            simulation.update();

            timeAccumulator -= tickDuration;
            steps++;
        }

        if (steps > 0 && timestamp - lastStatsUpdate > 300) {
            updateInterface();
            lastStatsUpdate = timestamp;
        }

        if (simulation.finished) {
            running = false;
            showEndScreen();
        }
    }

    // A tela é desenhada a cada quadro, mesmo quando não há
    // uma nova atualização da simulação.
    // Isso permite interpolar a posição dos habitantes.
    const interpolation = running && !paused
        ? Math.min(
            1,
            timeAccumulator / CONFIG.simulation.tickDuration
        )
        : 0;

    drawWorld(interpolation);

    requestAnimationFrame(gameLoop);
}

// -----------------------------------------------------
// EVENTOS DOS BOTÕES
// -----------------------------------------------------

elements.start.addEventListener("click", startSimulation);
elements.pause.addEventListener("click", pauseSimulation);
elements.speed.addEventListener("click", changeSpeed);
elements.finish.addEventListener("click", finishSimulation);
elements.newWorld.addEventListener("click", createNewWorld);
elements.restart.addEventListener("click", createNewWorld);
elements.fullscreen.addEventListener("click", toggleFullscreen);

document.addEventListener(
    "fullscreenchange",
    updateFullscreenButton
);

window.addEventListener("resize", resizeCanvas);

if ("ResizeObserver" in window) {
    const resizeObserver = new ResizeObserver(() => {
        resizeCanvas();
    });

    resizeObserver.observe(canvas.parentElement);
}

// -----------------------------------------------------
// INICIALIZAÇÃO
// -----------------------------------------------------

updateInterface();
resizeCanvas();

requestAnimationFrame(gameLoop);