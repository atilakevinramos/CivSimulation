import { CONFIG, WORLD_SIZES } from "./data.js";
import { Simulation } from "./simulation.js";
import { WorldRenderer } from "./renderer.js";

const canvas = document.getElementById("world-canvas");

const simulation = new Simulation();
const renderer = new WorldRenderer(canvas, simulation);

let running = false;
let paused = false;
let speedIndex = 0;
let lastUpdate = 0;
let lastStatsUpdate = 0;
let lastEventTime = null;
let lastFactionSignature = "";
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

    groups: document.getElementById("groups-stat"),
    factions: document.getElementById("factions-stat"),
    factionList: document.getElementById("faction-list"),

    initialPopulation: document.getElementById("initial-population"),
    maximumPopulation: document.getElementById("maximum-population"),
    maximumFactions: document.getElementById("maximum-factions"),
    genderRatio: document.getElementById("gender-ratio"),
    difficulty: document.getElementById("difficulty"),
    reproduction: document.getElementById("reproduction"),
    resources: document.getElementById("resources"),
    waterSources: document.getElementById("water-sources"),

    woodScarcity: document.getElementById("wood-scarcity"),
    stoneScarcity: document.getElementById("stone-scarcity"),
    woodScarcityValue: document.getElementById("wood-scarcity-value"),
    stoneScarcityValue: document.getElementById("stone-scarcity-value"),

    disasters: document.getElementById("disasters"),

    log: document.getElementById("event-log")
};

// -----------------------------------------------------
// CONTROLES DE ESCASSEZ
// -----------------------------------------------------

function updateScarcityLabels() {
    elements.woodScarcityValue.textContent =
        elements.woodScarcity.value;

    elements.stoneScarcityValue.textContent =
        elements.stoneScarcity.value;
}

elements.woodScarcity.addEventListener(
    "input",
    updateScarcityLabels
);

elements.stoneScarcity.addEventListener(
    "input",
    updateScarcityLabels
);

updateScarcityLabels();

// -----------------------------------------------------
// CONTROLES DE ZOOM
// -----------------------------------------------------

function createZoomControls() {
    const worldFrame = document.querySelector(".world-frame");

    const container = document.createElement("div");

    container.style.position = "absolute";
    container.style.top = "12px";
    container.style.right = "12px";
    container.style.zIndex = "3";
    container.style.display = "flex";
    container.style.alignItems = "center";
    container.style.gap = "5px";
    container.style.padding = "6px";
    container.style.border = "1px solid #526d57";
    container.style.borderRadius = "9px";
    container.style.background = "#14231ddd";
    container.style.boxShadow = "0 4px 12px #00000055";

    function createButton(label, title) {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = label;
        button.title = title;

        button.style.width = "32px";
        button.style.height = "30px";
        button.style.padding = "0";
        button.style.border = "1px solid #526d57";
        button.style.borderRadius = "6px";
        button.style.background = "#2b4031";
        button.style.color = "#e8eee9";
        button.style.fontSize = "18px";
        button.style.fontWeight = "bold";
        button.style.cursor = "pointer";

        button.addEventListener("mouseenter", () => {
            button.style.background = "#456348";
        });

        button.addEventListener("mouseleave", () => {
            button.style.background = "#2b4031";
        });

        return button;
    }

    const zoomOutButton = createButton("−", "Diminuir zoom");
    const zoomInButton = createButton("+", "Aumentar zoom");
    const resetButton = createButton("↺", "Voltar ao zoom recomendado");

    const percentage = document.createElement("span");

    percentage.style.minWidth = "48px";
    percentage.style.textAlign = "center";
    percentage.style.color = "#e8eee9";
    percentage.style.fontSize = "11px";
    percentage.style.fontWeight = "bold";

    function updateZoomControls() {
        percentage.textContent = `${renderer.getZoomPercentage()}%`;

        zoomOutButton.disabled = renderer.zoom <= renderer.minZoom;
        zoomInButton.disabled = renderer.zoom >= renderer.maxZoom;

        zoomOutButton.style.opacity = zoomOutButton.disabled ? "0.4" : "1";
        zoomInButton.style.opacity = zoomInButton.disabled ? "0.4" : "1";
    }

    renderer.updateZoomControls = updateZoomControls;

    zoomOutButton.addEventListener("click", () => {
        renderer.setZoom(renderer.zoom - 0.25);
        updateZoomControls();
    });

    zoomInButton.addEventListener("click", () => {
        renderer.setZoom(renderer.zoom + 0.25);
        updateZoomControls();
    });

    resetButton.addEventListener("click", () => {
        renderer.resetZoom();
        updateZoomControls();
    });

    container.append(
        zoomOutButton,
        percentage,
        zoomInButton,
        resetButton
    );

    worldFrame.appendChild(container);

    canvas.addEventListener("wheel", event => {
        event.preventDefault();

        const step = 0.15;

        if (event.deltaY < 0) {
            renderer.setZoom(renderer.zoom + step);
        } else {
            renderer.setZoom(renderer.zoom - step);
        }

        updateZoomControls();
    }, { passive: false });

    updateZoomControls();
}

createZoomControls();

// -----------------------------------------------------
// SELETOR DE TAMANHO DO MAPA
// -----------------------------------------------------

function createMapSizeSelector() {
    const field = document.createElement("label");
    field.className = "setup-field setup-field-full";

    const title = document.createElement("span");
    title.textContent = "Tamanho do mapa";

    const select = document.createElement("select");
    select.id = "map-size";

    for (const map of WORLD_SIZES) {
        const option = document.createElement("option");

        option.value = map.id;
        option.textContent = map.label;

        select.appendChild(option);
    }

    select.value = "small";

    const description = document.createElement("small");
    description.textContent =
        "Mapas maiores possuem mais espaço e mais recursos naturais.";

    field.append(title, select, description);

    const waterField = elements.waterSources.closest(".setup-field");

    waterField.parentElement.insertBefore(field, waterField);

    elements.mapSize = select;
}

createMapSizeSelector();

// -----------------------------------------------------
// RELATÓRIO FINAL
// -----------------------------------------------------

function createFinalReportInterface() {
    const card = elements.restart.parentElement;

    const container = document.createElement("div");
    container.style.width = "100%";
    container.style.marginTop = "20px";
    container.style.textAlign = "left";

    const title = document.createElement("h3");
    title.textContent = "Relatório da civilização";
    title.style.marginBottom = "8px";

    const description = document.createElement("p");
    description.textContent =
        "Copie este relatório e envie na conversa para analisarmos a história do mundo.";
    description.style.marginBottom = "10px";

    const textarea = document.createElement("textarea");
    textarea.id = "final-report";
    textarea.readOnly = true;
    textarea.rows = 14;
    textarea.style.width = "100%";
    textarea.style.boxSizing = "border-box";
    textarea.style.resize = "vertical";
    textarea.style.padding = "10px";
    textarea.style.borderRadius = "8px";
    textarea.style.fontFamily = "monospace";
    textarea.style.fontSize = "12px";
    textarea.style.marginBottom = "10px";

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.textContent = "📋 Copiar relatório";
    copyButton.className = "primary-button";
    copyButton.style.width = "100%";

    copyButton.addEventListener("click", async () => {
        textarea.focus();
        textarea.select();

        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(textarea.value);
            } else {
                const copied = document.execCommand("copy");

                if (!copied) {
                    throw new Error("Não foi possível copiar automaticamente.");
                }
            }

            copyButton.textContent = "✓ Relatório copiado!";
        } catch (error) {
            textarea.focus();
            textarea.select();
            copyButton.textContent = "Selecione o texto e pressione Ctrl+C";

            console.error("Erro ao copiar relatório:", error);
        }

        setTimeout(() => {
            copyButton.textContent = "📋 Copiar relatório";
        }, 2500);
    });

    container.append(title, description, textarea, copyButton);

    card.insertBefore(container, elements.restart);
    elements.finalReport = textarea;
}

createFinalReportInterface();

// -----------------------------------------------------
// CONFIGURAÇÕES DO MUNDO
// -----------------------------------------------------

function readWorldSettings() {
    const initialPopulation = Number(elements.initialPopulation.value);
    const maximumPopulation = Number(elements.maximumPopulation.value);
    const maximumFactions = Number(elements.maximumFactions.value);
    const waterSources = Number(elements.waterSources.value);

    const woodScarcity = Number(elements.woodScarcity.value);
    const stoneScarcity = Number(elements.stoneScarcity.value);

    if (
        !Number.isInteger(initialPopulation) ||
        initialPopulation < 2 ||
        initialPopulation > 300
    ) {
        alert("A população inicial precisa ser um número entre 2 e 300.");
        elements.initialPopulation.focus();
        return null;
    }

    if (
        !Number.isInteger(maximumPopulation) ||
        maximumPopulation < 2 ||
        maximumPopulation > 300
    ) {
        alert("O limite populacional precisa ser um número entre 2 e 300.");
        elements.maximumPopulation.focus();
        return null;
    }

    if (maximumPopulation < initialPopulation) {
        alert("O limite máximo não pode ser menor que a população inicial.");
        elements.maximumPopulation.focus();
        return null;
    }

    if (
        !Number.isInteger(maximumFactions) ||
        maximumFactions < 1 ||
        maximumFactions > 5
    ) {
        alert("O limite de facções precisa ser um número entre 1 e 5.");
        elements.maximumFactions.focus();
        return null;
    }

    if (
        !Number.isInteger(waterSources) ||
        waterSources < 1 ||
        waterSources > 10
    ) {
        alert("A quantidade de fontes de água precisa ficar entre 1 e 10.");
        elements.waterSources.focus();
        return null;
    }

    return {
        initialPopulation,
        maximumPopulation,
        maximumFactions,
        genderRatio: elements.genderRatio.value,
        difficulty: elements.difficulty.value,
        reproduction: elements.reproduction.value,
        resources: elements.resources.value,
        waterSources,
        woodScarcity,
        stoneScarcity,
        disasters: elements.disasters.value,
        mapSize: elements.mapSize.value
    };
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

    renderer.updateZoomForWorld();

    if (renderer.updateZoomControls) {
        renderer.updateZoomControls();
    }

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

    renderer.drawTerrainCache();
    updateInterface();
    renderer.drawWorld(0);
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

    renderer.drawWorld(0);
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

    elements.finalReport.value = simulation.getFinalReport();

    elements.status.textContent = "Simulação encerrada";
    elements.description.textContent =
        "A história deste mundo foi concluída.";

    elements.pause.disabled = true;
    elements.speed.disabled = true;
    elements.finish.disabled = true;

    document.querySelector(".status-dot")
        .classList.remove("running");

    updateInterface();
    renderer.drawWorld(0);
}

function createNewWorld() {
    simulation.reset();

    renderer.updateZoomForWorld();

    if (renderer.updateZoomControls) {
        renderer.updateZoomControls();
    }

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

    renderer.drawTerrainCache();
    updateInterface();
    renderer.drawWorld(0);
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

    renderer.resizeCanvas();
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

    const interpolation = running && !paused
        ? Math.min(
            1,
            timeAccumulator / CONFIG.simulation.tickDuration
        )
        : 0;

    renderer.drawWorld(interpolation);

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

window.addEventListener("resize", () => {
    renderer.resizeCanvas();
});

if ("ResizeObserver" in window) {
    const resizeObserver = new ResizeObserver(() => {
        renderer.resizeCanvas();
    });

    resizeObserver.observe(canvas.parentElement);
}

// -----------------------------------------------------
// INICIALIZAÇÃO
// -----------------------------------------------------

updateInterface();
renderer.resizeCanvas();

requestAnimationFrame(gameLoop);