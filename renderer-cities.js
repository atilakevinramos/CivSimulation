
import { getSprite } from "./renderer-assets.js";

// Verifica se existe uma rua em determinada posição.
function hasRoad(roadPositions, x, y) {
    return roadPositions.has(`${x},${y}`);
}

// Desenha uma parte conectada da rua.
// As extensões laterais fazem os caminhos se encontrarem
// sem deixar espaços nos cruzamentos.
function drawRoadShape(ctx, x, y, tileSize, roadPositions, road, width, color) {
    const centerX = x + tileSize / 2;
    const centerY = y + tileSize / 2;
    const halfWidth = width / 2;

    ctx.fillStyle = color;

    // Centro do caminho.
    ctx.fillRect(
        centerX - halfWidth,
        centerY - halfWidth,
        width,
        width
    );

    // Conexões com os tiles vizinhos.
    if (hasRoad(roadPositions, road.x - 1, road.y)) {
        ctx.fillRect(
            x,
            centerY - halfWidth,
            tileSize / 2 + 1,
            width
        );
    }

    if (hasRoad(roadPositions, road.x + 1, road.y)) {
        ctx.fillRect(
            centerX,
            centerY - halfWidth,
            tileSize / 2 + 1,
            width
        );
    }

    if (hasRoad(roadPositions, road.x, road.y - 1)) {
        ctx.fillRect(
            centerX - halfWidth,
            y,
            width,
            tileSize / 2 + 1
        );
    }

    if (hasRoad(roadPositions, road.x, road.y + 1)) {
        ctx.fillRect(
            centerX - halfWidth,
            centerY,
            width,
            tileSize / 2 + 1
        );
    }
}

function drawRoadTile(ctx, x, y, tileSize, roadPositions, road, index) {
    // Faixa externa: borda escura de terra compactada.
    const outerWidth = tileSize * 0.76;

    drawRoadShape(
        ctx,
        x,
        y,
        tileSize,
        roadPositions,
        road,
        outerWidth,
        "#62472f"
    );

    // Faixa interna: terra mais clara.
    const innerWidth = tileSize * 0.62;

    drawRoadShape(
        ctx,
        x,
        y,
        tileSize,
        roadPositions,
        road,
        innerWidth,
        "#98764f"
    );

    // Variação discreta para a rua não parecer uma faixa lisa.
    const seed = Math.abs(
        (road.x * 17 + road.y * 31 + index * 13) % 7
    );

    const detailSize = Math.max(1, tileSize * 0.045);

    ctx.fillStyle = "#d5b58a88";

    ctx.fillRect(
        x + tileSize * (0.30 + seed * 0.025),
        y + tileSize * 0.35,
        detailSize,
        detailSize
    );

    ctx.fillStyle = "#513a2b77";

    ctx.fillRect(
        x + tileSize * 0.61,
        y + tileSize * (0.56 + seed * 0.015),
        detailSize,
        detailSize
    );
}

export function drawCityRoads(renderer, layout) {
    const simulation = renderer.simulation;
    const ctx = renderer.ctx;

    const { tileSize, offsetX, offsetY } = layout;

    for (const city of simulation.cities || []) {
        if (!city.roads || city.roads.length === 0) continue;

        ctx.save();

        // Cria um índice para localizar rapidamente
        // as ruas vizinhas de cada trecho.
        const roadPositions = new Set(
            city.roads.map(road => `${road.x},${road.y}`)
        );

        // Limite territorial da cidade.
        const faction = simulation.factions.find(item =>
            item.id === city.factionId
        );

        if (faction) {
            ctx.strokeStyle = faction.color;
            ctx.globalAlpha = 0.30;
            ctx.lineWidth = Math.max(1, tileSize * 0.045);

            ctx.setLineDash([
                tileSize * 0.35,
                tileSize * 0.30
            ]);

            ctx.strokeRect(
                offsetX + (city.centerX - 7) * tileSize,
                offsetY + (city.centerY - 7) * tileSize,
                tileSize * 14,
                tileSize * 14
            );

            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
        }

        // Desenha primeiro as bordas e depois o interior
        // de cada trecho, mantendo as ruas conectadas.
        for (let index = 0; index < city.roads.length; index++) {
            const road = city.roads[index];

            const x = offsetX + road.x * tileSize;
            const y = offsetY + road.y * tileSize;

            drawRoadTile(
                ctx,
                x,
                y,
                tileSize,
                roadPositions,
                road,
                index
            );
        }

        ctx.restore();
    }
}
