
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

    // O spritesheet possui 7 quadros horizontais.
    const frameWidth = 16;
    const frameHeight = 24;
    const frameCount = 7;

    const animationSpeed = 170;

    // Cada casa recebe uma pequena diferença de tempo.
    // Isso evita que todas soltem fumaça sincronizadas.
    const frame = Math.floor(
        performance.now() / animationSpeed + houseIndex * 1.7
    ) % frameCount;

    const drawWidth = tileSize * 0.48;
    const drawHeight = tileSize * 0.72;

    ctx.save();

    ctx.globalAlpha = 0.88;
    ctx.imageSmoothingEnabled = false;

    // A fumaça aparece acima da região da chaminé.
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
// FOGUEIRA ANIMADA DO POVOADO
// -----------------------------------------------------

function findCampfirePosition(simulation) {
    const referencePoints = simulation.houses.length > 0
        ? simulation.houses
        : simulation.population.filter(person => person.alive);

    if (referencePoints.length === 0) return null;

    const centerX = referencePoints.reduce(
        (sum, item) => sum + item.x,
        0
    ) / referencePoints.length;

    const centerY = referencePoints.reduce(
        (sum, item) => sum + item.y,
        0
    ) / referencePoints.length;

    // Procuramos um ponto próximo ao centro do povoado,
    // evitando colocar a fogueira em cima de construções,
    // recursos naturais ou fontes de água.
    const candidates = [
        { x: centerX + 2.0, y: centerY + 1.2 },
        { x: centerX - 2.0, y: centerY + 1.2 },
        { x: centerX + 1.5, y: centerY - 2.0 },
        { x: centerX - 1.5, y: centerY - 2.0 },
        { x: centerX + 2.5, y: centerY },
        { x: centerX - 2.5, y: centerY }
    ];

    for (const candidate of candidates) {
        if (
            candidate.x < 1 ||
            candidate.y < 1 ||
            candidate.x > simulation.width - 1 ||
            candidate.y > simulation.height - 1
        ) {
            continue;
        }

        const insideWater = simulation.waterSources.some(source => {
            const dx = (candidate.x - source.x) / (source.radius * 1.3);
            const dy = (candidate.y - source.y) / (source.radius * 0.9);

            return dx * dx + dy * dy <= 1;
        });

        if (insideWater) continue;

        const nearObject = [
            ...simulation.trees,
            ...simulation.bushes,
            ...simulation.stones,
            ...simulation.fruitPlants,
            ...simulation.houses,
            ...simulation.warehouses
        ].some(object => {
            if (object.alive === false) return false;

            return Math.hypot(
                candidate.x - object.x,
                candidate.y - object.y
            ) < 1.25;
        });

        if (nearObject) continue;

        return candidate;
    }

    return null;
}

function drawCampfire(renderer, layout) {
    const fire = getSprite("campfire");

    if (!fire) return;

    const { tileSize, offsetX, offsetY } = layout;
    const simulation = renderer.simulation;

    const position = findCampfirePosition(simulation);

    if (!position) return;

    // O spritesheet possui 6 quadros horizontais.
    const frameWidth = 24;
    const frameHeight = 26;
    const frameCount = 6;

    const animationSpeed = 125;

    const frame = Math.floor(
        performance.now() / animationSpeed
    ) % frameCount;

    const x = offsetX + position.x * tileSize;
    const y = offsetY + position.y * tileSize;

    const drawWidth = tileSize * 0.92;
    const drawHeight = tileSize * 1.02;

    ctxDrawCampfire(
        renderer.ctx,
        fire,
        frame,
        frameWidth,
        frameHeight,
        x,
        y,
        drawWidth,
        drawHeight
    );
}

function ctxDrawCampfire(
    ctx,
    image,
    frame,
    frameWidth,
    frameHeight,
    x,
    y,
    drawWidth,
    drawHeight
) {
    ctx.save();

    // Pequena iluminação quente embaixo da chama.
    const glow = ctx.createRadialGradient(
        x,
        y - drawHeight * 0.35,
        1,
        x,
        y - drawHeight * 0.35,
        drawWidth * 0.85
    );

    glow.addColorStop(0, "#ffb34755");
    glow.addColorStop(1, "#ff8c0000");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(
        x,
        y - drawHeight * 0.35,
        drawWidth * 0.85,
        drawHeight * 0.55,
        0,
        0,
        Math.PI * 2
    );
    ctx.fill();

    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(
        image,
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

        // Fumaça animada acima da casa.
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

    // Uma fogueira decorativa próxima ao centro do povoado.
    drawCampfire(renderer, layout);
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

        // Estoques representados ao redor do armazém.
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

        ctx.fillStyle = "#f0d28a";
        ctx.font = `bold ${Math.max(7, tileSize * 0.28)}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";

        ctx.shadowColor = "#000000";
        ctx.shadowBlur = 3;

        ctx.fillText(
            "ARMAZÉM",
            x,
            y - tileSize * 1.45
        );

        ctx.restore();
    }
}
