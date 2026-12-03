
function hasRoad(roadPositions, x, y) {
    return roadPositions.has(`${x},${y}`);
}

function drawRoadShape(
    ctx,
    x,
    y,
    tileSize,
    roadPositions,
    road,
    width,
    color
) {
    const centerX = x + tileSize / 2;
    const centerY = y + tileSize / 2;
    const halfWidth = width / 2;

    ctx.fillStyle = color;

    ctx.fillRect(
        centerX - halfWidth,
        centerY - halfWidth,
        width,
        width
    );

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

function drawRoadTile(
    ctx,
    x,
    y,
    tileSize,
    roadPositions,
    road,
    index
) {
    const roadWidth = road.width ?? 0.76;

    const widthMultiplier = roadWidth;

    const outerWidth = tileSize * widthMultiplier;
    const innerWidth = tileSize * widthMultiplier * 0.80;

    const isMain = road.type === "main";
    const isOrganic = road.type === "organic";

    const outerColor = isMain
        ? "#57402c"
        : "#62472f";

    const innerColor = isMain
        ? "#a38459"
        : isOrganic
            ? "#8c714d"
            : "#98764f";

    drawRoadShape(
        ctx,
        x,
        y,
        tileSize,
        roadPositions,
        road,
        outerWidth,
        outerColor
    );

    drawRoadShape(
        ctx,
        x,
        y,
        tileSize,
        roadPositions,
        road,
        innerWidth,
        innerColor
    );

    const seed = Math.abs(
        (road.x * 17 + road.y * 31 + index * 13) % 7
    );

    const detailSize = Math.max(
        1,
        tileSize * 0.045
    );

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
        if (!city.roads || city.roads.length === 0) {
            continue;
        }

        ctx.save();

        const roadPositions = new Set(
            city.roads.map(road => `${road.x},${road.y}`)
        );

        const faction = simulation.factions.find(item =>
            item.id === city.factionId
        );

        if (faction) {
            const radius = 7 + city.developmentLevel * 2;

            ctx.strokeStyle = faction.color;
            ctx.globalAlpha = 0.30;
            ctx.lineWidth = Math.max(
                1,
                tileSize * 0.045
            );

            ctx.setLineDash([
                tileSize * 0.35,
                tileSize * 0.30
            ]);

            ctx.strokeRect(
                offsetX + (city.centerX - radius) * tileSize,
                offsetY + (city.centerY - radius) * tileSize,
                tileSize * radius * 2,
                tileSize * radius * 2
            );

            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
        }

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
