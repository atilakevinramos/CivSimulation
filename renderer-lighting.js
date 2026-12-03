
import { getSprite } from "./renderer-assets.js";

// -----------------------------------------------------
// CONFIGURAÇÕES DO CICLO DIA E NOITE
// -----------------------------------------------------

const DAY_CYCLE_DURATION = 120000;
const DAY_CYCLE_START = performance.now();

const MAX_NIGHT_DARKNESS = 0.64;

function getDayNightState() {
    const now = performance.now();

    const cycleProgress =
        ((now - DAY_CYCLE_START) % DAY_CYCLE_DURATION) /
        DAY_CYCLE_DURATION;

    const daylight = (
        Math.cos(cycleProgress * Math.PI * 2) + 1
    ) / 2;

    const night = 1 - daylight;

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

    const animationFrame = state.night > 0.12
        ? Math.floor(performance.now() / 420) % frameCount
        : 0;

    // Utiliza somente postes registrados nas cidades.
    // Não recalcula nem sorteia novas posições.
    for (const city of simulation.cities || []) {
        for (const position of city.lampPosts) {
            const x = offsetX + position.x * tileSize;
            const y = offsetY + position.y * tileSize;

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
}
