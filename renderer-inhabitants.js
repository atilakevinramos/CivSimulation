
import { getSprite } from "./renderer-assets.js";

// Guarda os contornos criados para evitar recriá-los a cada quadro.
const factionOutlineCache = new WeakMap();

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

// -----------------------------------------------------
// CONTORNO LUMINOSO DAS FACÇÕES
// -----------------------------------------------------

function createFactionOutlines(image, factionColor, frameWidth, frameHeight, frameCount) {
    if (
        !image ||
        !image.complete ||
        !image.naturalWidth ||
        !factionColor
    ) {
        return null;
    }

    let colorCache = factionOutlineCache.get(image);

    if (!colorCache) {
        colorCache = new Map();
        factionOutlineCache.set(image, colorCache);
    }

    if (colorCache.has(factionColor)) {
        return colorCache.get(factionColor);
    }

    try {
        // Espaço extra para o contorno não ser cortado.
        const padding = 3;

        const outlines = [];

        for (let frame = 0; frame < frameCount; frame++) {
            const sourceX = frame * frameWidth;

            const outlineCanvas = document.createElement("canvas");

            outlineCanvas.width = frameWidth + padding * 2;
            outlineCanvas.height = frameHeight + padding * 2;

            const outlineCtx = outlineCanvas.getContext("2d");

            if (!outlineCtx) {
                return null;
            }

            outlineCtx.imageSmoothingEnabled = false;

            // Primeiro desenha a silhueta expandida.
            // Cada quadro é tratado separadamente para evitar
            // que um personagem interfira no quadro vizinho.
            for (let offsetY = -2; offsetY <= 2; offsetY++) {
                for (let offsetX = -2; offsetX <= 2; offsetX++) {
                    if (
                        offsetX === 0 &&
                        offsetY === 0
                    ) {
                        continue;
                    }

                    if (
                        offsetX * offsetX + offsetY * offsetY > 5
                    ) {
                        continue;
                    }

                    outlineCtx.drawImage(
                        image,
                        sourceX,
                        0,
                        frameWidth,
                        frameHeight,
                        padding + offsetX,
                        padding + offsetY,
                        frameWidth,
                        frameHeight
                    );
                }
            }

            // Transforma a silhueta em uma camada da cor da facção.
            outlineCtx.globalCompositeOperation = "source-in";
            outlineCtx.fillStyle = factionColor;

            outlineCtx.fillRect(
                0,
                0,
                outlineCanvas.width,
                outlineCanvas.height
            );

            outlineCtx.globalCompositeOperation = "source-over";

            outlines.push(outlineCanvas);
        }

        colorCache.set(factionColor, outlines);

        return outlines;
    } catch (error) {
        console.warn(
            "Não foi possível criar o contorno do personagem:",
            error
        );

        return null;
    }
}

// -----------------------------------------------------
// ANIMAÇÃO DOS PERSONAGENS
// -----------------------------------------------------

function getAnimationPhase(person) {
    const identifier = String(person.id ?? person.name ?? "inhabitant");

    let hash = 0;

    for (let i = 0; i < identifier.length; i++) {
        hash = (hash * 31 + identifier.charCodeAt(i)) >>> 0;
    }

    return (hash % 1000) / 1000;
}

function drawCharacter(
    ctx,
    image,
    x,
    y,
    size,
    person,
    isMoving,
    factionColor
) {
    if (!image || !image.naturalWidth || !image.naturalHeight) {
        return false;
    }

    // Cada quadro dos personagens mede exatamente 24x32 pixels.
    const frameWidth = 24;
    const frameHeight = 32;

    const frameCount = Math.floor(image.naturalWidth / frameWidth);

    if (frameCount < 1 || image.naturalHeight < frameHeight) {
        return false;
    }

    const framesPerSecond = isMoving ? 8 : 3;

    const phase = getAnimationPhase(person);
    const animationTime = performance.now() / 1000;

    const currentFrame = Math.floor(
        animationTime * framesPerSecond + phase * frameCount
    ) % frameCount;

    const sourceX = currentFrame * frameWidth;

    const characterHeight = size;
    const characterWidth = size * (frameWidth / frameHeight);

    const destinationX = x - characterWidth / 2;
    const destinationY = y - characterHeight;

    // -------------------------------------------------
    // DESENHA O CONTORNO ANTES DO PERSONAGEM
    // -------------------------------------------------

    if (factionColor) {
        const outlines = createFactionOutlines(
            image,
            factionColor,
            frameWidth,
            frameHeight,
            frameCount
        );

        const outline = outlines
            ? outlines[currentFrame]
            : null;

        if (outline) {
            const padding = 3;

            const scaleX = characterWidth / frameWidth;
            const scaleY = characterHeight / frameHeight;

            ctx.save();

            // Brilho proporcional ao tamanho do personagem.
            ctx.shadowColor = factionColor;
            ctx.shadowBlur = Math.max(1, size * 0.18);

            ctx.globalAlpha = 0.95;

            ctx.drawImage(
                outline,
                destinationX - padding * scaleX,
                destinationY - padding * scaleY,
                characterWidth + padding * 2 * scaleX,
                characterHeight + padding * 2 * scaleY
            );

            ctx.restore();
        }
    }

    // -------------------------------------------------
    // DESENHA O SPRITE ORIGINAL POR CIMA
    // -------------------------------------------------

    ctx.drawImage(
        image,
        sourceX,
        0,
        frameWidth,
        frameHeight,
        destinationX,
        destinationY,
        characterWidth,
        characterHeight
    );

    return true;
}

// -----------------------------------------------------
// PERSONAGEM ALTERNATIVO
// -----------------------------------------------------

function drawFallback(ctx, x, y, radius, person, factionColor) {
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

    let bodyColor = factionColor || "#4779b6";

    if (!factionColor) {
        if (person.personality === "Explorador") {
            bodyColor = "#e6bd5d";
        } else if (person.personality === "Cooperativo") {
            bodyColor = "#72b6cf";
        } else if (person.personality === "Ambicioso") {
            bodyColor = "#c37fce";
        }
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

// -----------------------------------------------------
// DESENHO DOS HABITANTES
// -----------------------------------------------------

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

        // O tamanho acompanha proporcionalmente o tile.
        const radius = tileSize * 0.32;

        const faction = factionById.get(person.factionId);

        const factionColor = faction ? faction.color : null;

        const characterType = getCharacterType(person);

        const movement = getMovement(person);

        const sprite = getCharacterSprite(
            person,
            characterType,
            movement.direction,
            movement.isMoving
        );

        // Remove o tamanho mínimo fixo que aumentava os
        // personagens visualmente nos mapas maiores.
        const characterSize = Math.max(1, tileSize * 1.05);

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
            movement.isMoving,
            factionColor
        );

        // Desenho alternativo caso o sprite não carregue.
        if (!drawn) {
            drawFallback(
                ctx,
                x,
                y,
                radius,
                person,
                factionColor
            );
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
