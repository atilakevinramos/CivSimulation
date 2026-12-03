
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

function getMovement(person) {
    const dx = person.x - person.prevX;
    const dy = person.y - person.prevY;

    const isMoving = Math.abs(dx) + Math.abs(dy) > 0.001;

    let direction = person.lastDirection || person.direction || "Down";

    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 0.001) {
        direction = dx < 0 ? "Left" : "Right";
    } else if (Math.abs(dy) > 0.001) {
        direction = dy < 0 ? "Up" : "Down";
    }

    return {
        isMoving,
        direction
    };
}

function getCharacterSprite(person, characterType, direction, isMoving) {
    if (isMoving) {
        const walkingSprite = getSprite(
            `${characterType}Walk${direction}`
        );

        if (walkingSprite) {
            return walkingSprite;
        }
    }

    return getSprite(`${characterType}${direction}`);
}

function getAnimationPhase(person) {
    const identifier = String(person.id ?? person.name ?? "inhabitant");

    let hash = 0;

    for (let i = 0; i < identifier.length; i++) {
        hash = (hash * 31 + identifier.charCodeAt(i)) >>> 0;
    }

    return (hash % 1000) / 1000;
}

function drawCharacter(ctx, image, x, y, size, person, isMoving) {
    if (!image || !image.naturalWidth || !image.naturalHeight) {
        return false;
    }

    const frameHeight = image.naturalHeight;

    // Descobre automaticamente a quantidade de quadros.
    // Repouso: 4 quadros.
    // Caminhada: 6 quadros.
    const frameCount = Math.round(
        image.naturalWidth / image.naturalHeight
    );

    // Calcula a largura correta de cada quadro.
    const frameWidth = image.naturalWidth / frameCount;

    if (!frameWidth || !frameHeight || frameCount < 1) {
        return false;
    }

    const framesPerSecond = isMoving ? 8 : 3;

    const phase = getAnimationPhase(person);
    const animationTime = performance.now() / 1000;

    const currentFrame = Math.floor(
        animationTime * framesPerSecond + phase * frameCount
    ) % frameCount;

    const sourceX = currentFrame * frameWidth;

    // Mantém a proporção original do desenho.
    const characterHeight = size;
    const characterWidth = size * (frameWidth / frameHeight);

    ctx.drawImage(
        image,
        sourceX,
        0,
        frameWidth,
        frameHeight,
        x - characterWidth / 2,
        y - characterHeight,
        characterWidth,
        characterHeight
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

        const characterType = getCharacterType(person);

        const movement = getMovement(person);

        const sprite = getCharacterSprite(
            person,
            characterType,
            movement.direction,
            movement.isMoving
        );

        const characterSize = Math.max(12, tileSize * 1.05);

        const walkingBob = movement.isMoving
            ? Math.sin(
                performance.now() / 65 +
                getAnimationPhase(person) * 6
            ) * tileSize * 0.035
            : 0;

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

        const drawn = drawCharacter(
            ctx,
            sprite,
            x,
            y + tileSize * 0.30 + walkingBob,
            characterSize,
            person,
            movement.isMoving
        );

        // Desenho alternativo caso o sprite não carregue.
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
