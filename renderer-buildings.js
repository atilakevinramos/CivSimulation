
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

export function drawHouses(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    const houseVariants = [
        "houseRed",
        "houseBlue",
        "houseGreen"
    ];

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

        ctx.restore();
    }
}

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
