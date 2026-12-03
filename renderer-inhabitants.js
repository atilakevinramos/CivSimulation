
import { getSprite } from "./renderer-assets.js";

function getCharacterType(person) {
    if (person.age <= 12) {
        return "child";
    }

    if (person.age >= 60) {
        return "elder";
    }

    if (person.profession === "Agricultor") {
        return "farmer";
    }

    return "villager";
}

function getDirection(person) {
    const dx = person.x - person.prevX;
    const dy = person.y - person.prevY;

    if (Math.abs(dx) > Math.abs(dy)) {
        return dx < 0 ? "Left" : "Right";
    }

    if (Math.abs(dy) > 0) {
        return dy < 0 ? "Up" : "Down";
    }

    return "Down";
}

function drawCharacter(ctx, image, x, y, size) {
    if (!image) return false;

    // Os sprites de repouso possuem quatro quadros horizontais.
    const frameWidth = image.naturalWidth / 4;
    const frameHeight = image.naturalHeight;

    if (!frameWidth || !frameHeight) return false;

    ctx.drawImage(
        image,
        0,
        0,
        frameWidth,
        frameHeight,
        x - size / 2,
        y - size,
        size,
        size
    );

    return true;
}

function drawFallback(ctx, x, y, radius, person) {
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

    ctx.fillStyle = "#403a32";
    ctx.fillRect(
        x - radius * 0.35,
        y + radius * 1.05,
        radius * 0.25,
        radius * 0.40
    );
    ctx.fillRect(
        x + radius * 0.10,
        y + radius * 1.05,
        radius * 0.25,
        radius * 0.40
    );
}

export function drawInhabitants(renderer, layout, interpolation = 0) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    const factionById = new Map();

    for (const faction of renderer.simulation.factions) {
        factionById.set(faction.id, faction);
    }

    for (const person of renderer.simulation.population) {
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
            y + radius * 0.75,
            radius * 0.75,
            radius * 0.28,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // Sprite correspondente à idade e profissão.
        const characterType = getCharacterType(person);
        const direction = getDirection(person);

        const sprite = getSprite(
            `${characterType}${direction}`
        );

        const characterSize = Math.max(12, tileSize * 1.05);

        const drawn = drawCharacter(
            ctx,
            sprite,
            x,
            y + tileSize * 0.30,
            characterSize
        );

        // Mantém o desenho anterior como alternativa.
        if (!drawn) {
            drawFallback(ctx, x, y, radius, person);
        }

        // Identificação visual da facção.
        if (faction) {
            ctx.strokeStyle = faction.color;
            ctx.lineWidth = Math.max(2, tileSize * 0.07);

            ctx.beginPath();
            ctx.arc(
                x,
                y + radius * 0.25,
                radius * 1.05,
                0,
                Math.PI * 2
            );
            ctx.stroke();

            ctx.fillStyle = faction.color;
            ctx.beginPath();
            ctx.arc(
                x + radius * 0.65,
                y - radius * 0.65,
                Math.max(2, tileSize * 0.09),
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
                y - radius * 1.15
            );
        }

        ctx.restore();
    }
}
