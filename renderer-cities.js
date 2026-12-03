
import { getSprite } from "./renderer-assets.js";

function drawRoadTile(ctx, ground, x, y, tileSize, variation) {
    // Reutiliza uma textura do terreno como base da rua.
    if (ground) {
        ctx.drawImage(
            ground,
            0,
            0,
            16,
            16,
            x,
            y,
            tileSize + 0.5,
            tileSize + 0.5
        );
    } else {
        ctx.fillStyle = "#8b704d";
        ctx.fillRect(x, y, tileSize + 0.5, tileSize + 0.5);
    }

    // Tonalidade de terra aplicada sobre a textura original.
    ctx.fillStyle = "rgba(112, 79, 48, 0.78)";
    ctx.fillRect(x, y, tileSize + 0.5, tileSize + 0.5);

    // Pequenos detalhes para dar aparência de caminho de terra.
    const speckSize = Math.max(1, tileSize * 0.055);

    ctx.fillStyle = "#d0ad7c55";

    ctx.fillRect(
        x + tileSize * (0.2 + variation * 0.025),
        y + tileSize * 0.28,
        speckSize,
        speckSize
    );

    ctx.fillRect(
        x + tileSize * 0.68,
        y + tileSize * 0.72,
        speckSize,
        speckSize
    );

    ctx.fillStyle = "#4e382c33";

    ctx.fillRect(
        x + tileSize * 0.42,
        y + tileSize * 0.58,
        speckSize,
        speckSize
    );
}

export function drawCityRoads(renderer, layout) {
    const simulation = renderer.simulation;
    const ctx = renderer.ctx;

    const {
        tileSize,
        offsetX,
        offsetY
    } = layout;

    const ground = getSprite("ground");

    for (const city of simulation.cities || []) {
        ctx.save();

        // Primeiro desenha o território da cidade.
        const faction = simulation.factions.find(item =>
            item.id === city.factionId
        );

        if (faction) {
            const territorySize = CITY_TERRITORY_SIZE(tileSize);

            ctx.strokeStyle = faction.color;
            ctx.globalAlpha = 0.32;
            ctx.lineWidth = Math.max(1, tileSize * 0.055);
            ctx.setLineDash([
                tileSize * 0.35,
                tileSize * 0.28
            ]);

            ctx.strokeRect(
                offsetX + (city.centerX - 7) * tileSize,
                offsetY + (city.centerY - 7) * tileSize,
                territorySize,
                territorySize
            );

            ctx.setLineDash([]);
        }

        // Depois desenha todas as ruas permanentes.
        for (let index = 0; index < city.roads.length; index++) {
            const road = city.roads[index];

            const x = offsetX + road.x * tileSize;
            const y = offsetY + road.y * tileSize;

            drawRoadTile(
                ctx,
                ground,
                x,
                y,
                tileSize,
                index % 4
            );
        }

        ctx.restore();
    }
}

function CITY_TERRITORY_SIZE(tileSize) {
    return tileSize * 14;
}
