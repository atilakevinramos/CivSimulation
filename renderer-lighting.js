
import { getSprite } from "./renderer-assets.js";

// -----------------------------------------------------
// CONFIGURAÇÕES DO CICLO DIA E NOITE
// -----------------------------------------------------

const DAY_CYCLE_DURATION = 120000;

// Intensidade máxima do escurecimento noturno.
const MAX_NIGHT_DARKNESS = 0.64;

// O ciclo começa durante o dia.
// Depois passa pelo pôr do sol, noite e amanhecer.
function getDayNightState() {
    const now = performance.now();

    const cycleProgress =
        (now % DAY_CYCLE_DURATION) / DAY_CYCLE_DURATION;

    // 0 = dia
    // 0.5 = noite
    // 1 = próximo amanhecer
    const daylight = (
        Math.cos(cycleProgress * Math.PI * 2) + 1
    ) / 2;

    const night = 1 - daylight;

    // O tom quente fica mais evidente no amanhecer e entardecer.
    const twilight = Math.max(
        0,
        1 - Math.abs(daylight - 0.5) * 2
    );

    return {
        daylight,
        night,
        twilight,
        cycleProgress
    };
}

// -----------------------------------------------------
// POSIÇÕES DOS POSTES
// -----------------------------------------------------

function isPositionNearWater(simulation, x, y) {
    return simulation.waterSources.some(source => {
        const dx = (x - source.x) / (source.radius * 1.3);
        const dy = (y - source.y) / (source.radius * 0.9);

        return dx * dx + dy * dy <= 1;
    });
}

function isPositionNearObject(simulation, x, y) {
    const objectGroups = [
        simulation.trees,
        simulation.bushes,
        simulation.stones,
        simulation.fruitPlants,
        simulation.houses,
        simulation.warehouses
    ];

    for (const objects of objectGroups) {
        for (const object of objects) {
            if (object.alive === false) continue;

            const distance = Math.hypot(
                x - object.x,
                y - object.y
            );

            if (distance < 1.35) {
                return true;
            }
        }
    }

    return false;
}

function createLampPositions(simulation) {
    const positions = [];

    // Distribuição regular pelo mapa.
    // Os intervalos mantêm os postes organizados.
    const horizontalSpacing = 12;
    const verticalSpacing = 12;

    for (
        let y = 6;
        y < simulation.height - 3;
        y += verticalSpacing
    ) {
        for (
            let x = 6;
            x < simulation.width - 3;
            x += horizontalSpacing
        ) {
            if (isPositionNearWater(simulation, x, y)) {
                continue;
            }

            if (isPositionNearObject(simulation, x, y)) {
                continue;
            }

            positions.push({ x, y });
        }
    }

    return positions;
}

// -----------------------------------------------------
// ESCURECIMENTO DO MAPA
// -----------------------------------------------------

export function drawDayNight(renderer, layout) {
    const ctx = renderer.ctx;
    const simulation = renderer.simulation;

    const {
        tileSize,
        offsetX,
        offsetY
    } = layout;

    const state = getDayNightState();

    renderer.dayNightState = state;

    const mapWidth = simulation.width * tileSize;
    const mapHeight = simulation.height * tileSize;

    ctx.save();

    // Escurece somente a área do mapa.
    // A interface ao redor do canvas não é afetada.
    if (state.night > 0.01) {
        ctx.fillStyle = `rgba(9, 16, 35, ${
            state.night * MAX_NIGHT_DARKNESS
        })`;

        ctx.fillRect(
            offsetX,
            offsetY,
            mapWidth,
            mapHeight
        );
    }

    // Tom quente suave durante o amanhecer e entardecer.
    if (state.twilight > 0.01) {
        ctx.fillStyle = `rgba(255, 139, 67, ${
            state.twilight * 0.075
        })`;

        ctx.fillRect(
            offsetX,
            offsetY,
            mapWidth,
            mapHeight
        );
    }

    ctx.restore();

    return state;
}

// -----------------------------------------------------
// HALO DE LUZ DOS POSTES
// -----------------------------------------------------

function drawLampGlow(ctx, x, y, tileSize, intensity) {
    if (intensity <= 0.01) return;

    const radius = tileSize * 3.4;

    const gradient = ctx.createRadialGradient(
        x,
        y - tileSize * 0.9,
        1,
        x,
        y - tileSize * 0.9,
        radius
    );

    gradient.addColorStop(
        0,
        `rgba(255, 218, 143, ${intensity * 0.48})`
    );

    gradient.addColorStop(
        0.25,
        `rgba(255, 190, 105, ${intensity * 0.27})`
    );

    gradient.addColorStop(
        0.58,
        `rgba(255, 166, 91, ${intensity * 0.11})`
    );

    gradient.addColorStop(
        1,
        "rgba(255, 166, 91, 0)"
    );

    ctx.save();

    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.arc(
        x,
        y - tileSize * 0.9,
        radius,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.restore();
}

// -----------------------------------------------------
// DESENHO DOS POSTES
// -----------------------------------------------------

export function drawLampPosts(renderer, layout) {
    const lampImage = getSprite("lampPost");

    if (!lampImage) return;

    const ctx = renderer.ctx;
    const simulation = renderer.simulation;

    const {
        tileSize,
        offsetX,
        offsetY
    } = layout;

    const state = renderer.dayNightState
        || getDayNightState();

    // O asset possui dois quadros horizontais.
    const frameWidth = 24;
    const frameHeight = 34;
    const frameCount = 2;

    // A animação fica mais evidente quando está escuro.
    const animationFrame = state.night > 0.12
        ? Math.floor(performance.now() / 420) % frameCount
        : 0;

    const lampPositions = createLampPositions(simulation);

    for (const position of lampPositions) {
        const x = offsetX + position.x * tileSize;
        const y = offsetY + position.y * tileSize;

        // Luz quente projetada no chão.
        drawLampGlow(
            ctx,
            x,
            y,
            tileSize,
            state.night
        );

        const drawWidth = tileSize * 1.05;
        const drawHeight = tileSize * 1.52;

        ctx.save();

        ctx.imageSmoothingEnabled = false;

        // Durante o dia, o poste permanece visível,
        // mas com a iluminação apagada.
        ctx.globalAlpha = 0.88 + state.night * 0.12;

        ctx.drawImage(
            lampImage,
            animationFrame * frameWidth,
            0,
            frameWidth,
            frameHeight,
            x - drawWidth / 2,
            y - drawHeight,
            drawWidth,
            drawHeight
        );

        ctx.restore();
    }
}
