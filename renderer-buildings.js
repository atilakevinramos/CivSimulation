
import { CONFIG } from "./data.js";
import { getSprite } from "./renderer-assets.js";

function drawBuildingSprite(ctx, image, x, y, width, height) {
    if (!image) return false;

    const ratio = image.naturalWidth / image.naturalHeight;

    let drawWidth = width;
    let drawHeight = height;

    if (drawWidth / drawHeight > ratio) {
        drawWidth = drawHeight * ratio;
    } else {
        drawHeight = drawWidth / ratio;
    }

    ctx.drawImage(
        image,
        x - drawWidth / 2,
        y - drawHeight,
        drawWidth,
        drawHeight
    );

    return true;
}

function drawHouseFallback(ctx, x, y, size) {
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

    ctx.fillStyle = CONFIG.graphics.houseColor;

    ctx.beginPath();
    ctx.moveTo(x - size * 0.44, y - size * 0.02);
    ctx.lineTo(x, y - size * 0.53);
    ctx.lineTo(x + size * 0.44, y - size * 0.02);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#493326";

    ctx.fillRect(
        x - size * 0.09,
        y + size * 0.18,
        size * 0.18,
        size * 0.30
    );
}

// -----------------------------------------------------
// FUMAÇA ANIMADA DAS CASAS
// -----------------------------------------------------

function drawChimneySmoke(ctx, x, y, tileSize, houseIndex) {
    const smoke = getSprite("chimneySmoke");

    if (!smoke) return;

    const frameWidth = 16;
    const frameHeight = 24;
    const frameCount = 7;

    const animationSpeed = 170;

    const frame = Math.floor(
        performance.now() / animationSpeed + houseIndex * 1.7
    ) % frameCount;

    const drawWidth = tileSize * 0.48;
    const drawHeight = tileSize * 0.72;

    ctx.save();

    ctx.globalAlpha = 0.88;
    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(
        smoke,
        frame * frameWidth,
        0,
        frameWidth,
        frameHeight,
        x - tileSize * 0.28,
        y - tileSize * 2.02,
        drawWidth,
        drawHeight
    );

    ctx.restore();
}

// -----------------------------------------------------
// FOGUEIRAS FIXAS DAS CIDADES
// -----------------------------------------------------

function drawCampfire(ctx, fire, city, layout) {
    if (!fire || !city) return;

    const { tileSize, offsetX, offsetY } = layout;

    // A fogueira fica sempre no mesmo ponto relativo
    // ao centro da cidade. Não depende dos habitantes.
    // O deslocamento evita colocá-la diretamente sobre as ruas.
    const positionX = city.centerX + 1.25;
    const positionY = city.centerY + 1.25;

    const x = offsetX + positionX * tileSize;
    const y = offsetY + positionY * tileSize;

    const frameWidth = 24;
    const frameHeight = 26;
    const frameCount = 6;

    const animationSpeed = 125;

    // Cada cidade recebe uma pequena diferença na animação,
    // mas a posição da fogueira permanece fixa.
    const frame = Math.floor(
        performance.now() / animationSpeed + city.id * 1.3
    ) % frameCount;

    const drawWidth = tileSize * 0.92;
    const drawHeight = tileSize * 1.02;

    ctx.save();

    // Sombra no chão.
    ctx.fillStyle = "#00000035";

    ctx.beginPath();

    ctx.ellipse(
        x,
        y + tileSize * 0.04,
        tileSize * 0.38,
        tileSize * 0.15,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();

    // Brilho quente ao redor da chama.
    const glow = ctx.createRadialGradient(
        x,
        y - drawHeight * 0.35,
        1,
        x,
        y - drawHeight * 0.35,
        drawWidth * 0.95
    );

    glow.addColorStop(0, "#ffb34766");
    glow.addColorStop(0.45, "#ff8c0030");
    glow.addColorStop(1, "#ff8c0000");

    ctx.fillStyle = glow;

    ctx.beginPath();

    ctx.ellipse(
        x,
        y - drawHeight * 0.35,
        drawWidth * 0.95,
        drawHeight * 0.58,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();

    // Anima somente o sprite da chama.
    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(
        fire,
        frame * frameWidth,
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

function drawCityCampfires(renderer, layout) {
    const fire = getSprite("campfire");

    if (!fire) return;

    const ctx = renderer.ctx;
    const cities = renderer.simulation.cities || [];

    for (const city of cities) {
        drawCampfire(ctx, fire, city, layout);
    }
}

// -----------------------------------------------------
// CASAS
// -----------------------------------------------------

export function drawHouses(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    const houseVariants = [
        "houseRed",
        "houseBlue",
        "houseGreen"
    ];

    let houseIndex = 0;

    for (const house of renderer.simulation.houses) {
        const x = offsetX + house.x * tileSize;
        const y = offsetY + house.y * tileSize;

        const seed = Math.abs(
            Math.floor(house.x * 17 + house.y * 31)
        );

        const image = getSprite(
            houseVariants[seed % houseVariants.length]
        );

        const size = tileSize * 1.65;

        ctx.save();

        ctx.fillStyle = "#00000035";

        ctx.beginPath();

        ctx.ellipse(
            x,
            y + tileSize * 0.12,
            tileSize * 0.58,
            tileSize * 0.20,
            0,
            0,
            Math.PI * 2
        );

        ctx.fill();

        const drawn = drawBuildingSprite(
            ctx,
            image,
            x,
            y + tileSize * 0.30,
            size,
            size
        );

        if (!drawn) {
            drawHouseFallback(ctx, x, y, tileSize);
        }

        drawChimneySmoke(
            ctx,
            x,
            y,
            tileSize,
            houseIndex
        );

        ctx.restore();

        houseIndex++;
    }

    // As fogueiras são desenhadas depois das casas,
    // mas ficam sempre presas às posições das cidades.
    drawCityCampfires(renderer, layout);
}

// -----------------------------------------------------
// ARMAZÉNS
// -----------------------------------------------------

export function drawWarehouses(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    for (const warehouse of renderer.simulation.warehouses) {
        const x = offsetX + warehouse.x * tileSize;
        const y = offsetY + warehouse.y * tileSize;

        const size = tileSize * 2.05;

        ctx.save();

        ctx.fillStyle = "#00000040";

        ctx.beginPath();

        ctx.ellipse(
            x,
            y + tileSize * 0.18,
            tileSize * 0.78,
            tileSize * 0.25,
            0,
            0,
            Math.PI * 2
        );

        ctx.fill();

        const image = getSprite("houseLargeBlue");

        if (!drawBuildingSprite(
            ctx,
            image,
            x,
            y + tileSize * 0.35,
            size,
            size
        )) {
            drawHouseFallback(ctx, x, y, tileSize * 1.4);
        }

        // Estoques ao redor do armazém.
        drawBuildingSprite(
            ctx,
            getSprite("crate"),
            x - tileSize * 0.48,
            y + tileSize * 0.20,
            tileSize * 0.48,
            tileSize * 0.48
        );

        drawBuildingSprite(
            ctx,
            getSprite("grainSack"),
            x + tileSize * 0.48,
            y + tileSize * 0.20,
            tileSize * 0.42,
            tileSize * 0.48
        );

        drawBuildingSprite(
            ctx,
            getSprite("barrel"),
            x + tileSize * 0.70,
            y + tileSize * 0.22,
            tileSize * 0.42,
            tileSize * 0.48
        );

        // O nome ARMAZÉM permanece removido.
        ctx.restore();
    }
}
