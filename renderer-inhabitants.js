
import { getSprite } from "./renderer-assets.js";

// Cache das versões coloridas dos personagens.
// Cada sprite e cada cor de facção terão uma versão própria.
const factionSpriteCache = new WeakMap();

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
// CONVERSÃO DE CORES
// -----------------------------------------------------

function hexToHsl(color) {
    if (!color) return null;

    let r;
    let g;
    let b;

    const hex = String(color).trim();

    const shortHex = hex.match(/^#([0-9a-f]{3})$/i);
    const longHex = hex.match(/^#([0-9a-f]{6})$/i);

    if (shortHex) {
        r = parseInt(shortHex[1][0] + shortHex[1][0], 16) / 255;
        g = parseInt(shortHex[1][1] + shortHex[1][1], 16) / 255;
        b = parseInt(shortHex[1][2] + shortHex[1][2], 16) / 255;
    } else if (longHex) {
        r = parseInt(hex.slice(1, 3), 16) / 255;
        g = parseInt(hex.slice(3, 5), 16) / 255;
        b = parseInt(hex.slice(5, 7), 16) / 255;
    } else {
        const rgb = hex.match(
            /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i
        );

        if (!rgb) return null;

        r = Number(rgb[1]) / 255;
        g = Number(rgb[2]) / 255;
        b = Number(rgb[3]) / 255;
    }

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);

    let h = 0;
    let s = 0;

    const l = (max + min) / 2;

    if (max !== min) {
        const difference = max - min;

        s = l > 0.5
            ? difference / (2 - max - min)
            : difference / (max + min);

        switch (max) {
            case r:
                h = (g - b) / difference + (g < b ? 6 : 0);
                break;

            case g:
                h = (b - r) / difference + 2;
                break;

            case b:
                h = (r - g) / difference + 4;
                break;
        }

        h /= 6;
    }

    return {
        h,
        s,
        l
    };
}

function hslToRgb(h, s, l) {
    const hueToRgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;

        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;

        return p;
    };

    let r;
    let g;
    let b;

    if (s === 0) {
        r = g = b = l;
    } else {
        const q = l < 0.5
            ? l * (1 + s)
            : l + s - l * s;

        const p = 2 * l - q;

        r = hueToRgb(p, q, h + 1 / 3);
        g = hueToRgb(p, q, h);
        b = hueToRgb(p, q, h - 1 / 3);
    }

    return [
        Math.round(r * 255),
        Math.round(g * 255),
        Math.round(b * 255)
    ];
}

// -----------------------------------------------------
// RECOLORAÇÃO DAS ROUPAS
// -----------------------------------------------------

function isClothingPixel(characterType, x, y, h, s, l) {
    // Evita pintar transparências, contornos e pixels quase brancos.
    if (s < 0.18 || l < 0.12 || l > 0.88) {
        return false;
    }

    // A cabeça, o cabelo e o chapéu ficam fora da área principal.
    // A região do tronco e das pernas é analisada separadamente.
    if (y < 12 || y > 26) {
        return false;
    }

    // Evita recolorir os pixels muito escuros dos contornos.
    if (l < 0.16) {
        return false;
    }

    // Proteção adicional para tons de pele alaranjados.
    // A região da cabeça já está excluída acima.
    if (h >= 0.035 && h <= 0.13 && s > 0.35) {
        return false;
    }

    return true;
}

function createFactionSprite(image, characterType, factionColor) {
    if (
        !image ||
        !image.complete ||
        !image.naturalWidth ||
        !factionColor
    ) {
        return image;
    }

    const targetColor = hexToHsl(factionColor);

    if (!targetColor) {
        return image;
    }

    let colorCache = factionSpriteCache.get(image);

    if (!colorCache) {
        colorCache = new Map();
        factionSpriteCache.set(image, colorCache);
    }

    const cacheKey = `${characterType}_${factionColor}`;

    if (colorCache.has(cacheKey)) {
        return colorCache.get(cacheKey);
    }

    try {
        const canvas = document.createElement("canvas");

        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;

        const ctx = canvas.getContext("2d", {
            willReadFrequently: true
        });

        if (!ctx) {
            return image;
        }

        ctx.imageSmoothingEnabled = false;

        ctx.drawImage(image, 0, 0);

        const imageData = ctx.getImageData(
            0,
            0,
            canvas.width,
            canvas.height
        );

        const pixels = imageData.data;

        for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
                const index = (y * canvas.width + x) * 4;

                const alpha = pixels[index + 3];

                if (alpha === 0) continue;

                const originalR = pixels[index] / 255;
                const originalG = pixels[index + 1] / 255;
                const originalB = pixels[index + 2] / 255;

                const max = Math.max(
                    originalR,
                    originalG,
                    originalB
                );

                const min = Math.min(
                    originalR,
                    originalG,
                    originalB
                );

                const lightness = (max + min) / 2;

                let hue = 0;
                let saturation = 0;

                if (max !== min) {
                    const difference = max - min;

                    saturation = lightness > 0.5
                        ? difference / (2 - max - min)
                        : difference / (max + min);

                    switch (max) {
                        case originalR:
                            hue =
                                (originalG - originalB) / difference +
                                (originalG < originalB ? 6 : 0);
                            break;

                        case originalG:
                            hue =
                                (originalB - originalR) / difference + 2;
                            break;

                        case originalB:
                            hue =
                                (originalR - originalG) / difference + 4;
                            break;
                    }

                    hue /= 6;
                }

                if (
                    !isClothingPixel(
                        characterType,
                        x,
                        y,
                        hue,
                        saturation,
                        lightness
                    )
                ) {
                    continue;
                }

                // Mantém a luminosidade original para preservar
                // as sombras e os detalhes do desenho.
                const newSaturation = Math.min(
                    0.95,
                    Math.max(0.45, saturation)
                );

                const [r, g, b] = hslToRgb(
                    targetColor.h,
                    newSaturation,
                    lightness
                );

                pixels[index] = r;
                pixels[index + 1] = g;
                pixels[index + 2] = b;
            }
        }

        ctx.putImageData(imageData, 0, 0);

        colorCache.set(cacheKey, canvas);

        return canvas;
    } catch (error) {
        console.warn(
            "Não foi possível recolorir o personagem:",
            error
        );

        return image;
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
    characterType,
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

    // Obtém a versão colorida sem modificar o sprite original.
    const coloredImage = factionColor
        ? createFactionSprite(image, characterType, factionColor)
        : image;

    const framesPerSecond = isMoving ? 8 : 3;

    const phase = getAnimationPhase(person);
    const animationTime = performance.now() / 1000;

    const currentFrame = Math.floor(
        animationTime * framesPerSecond + phase * frameCount
    ) % frameCount;

    const sourceX = currentFrame * frameWidth;

    const characterHeight = size;
    const characterWidth = size * (frameWidth / frameHeight);

    ctx.drawImage(
        coloredImage,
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

        const radius = Math.max(4, tileSize * 0.32);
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
            movement.isMoving,
            characterType,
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

        // A cor da roupa agora identifica a facção.
        // O círculo e a bolinha antigos foram removidos.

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
