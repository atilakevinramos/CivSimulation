
import { CONFIG } from "./data.js";
import { getSprite } from "./renderer-assets.js";

// Escolhe uma variação de forma estável.
// Assim, o objeto não troca de aparência a cada quadro.
function chooseVariation(options, x, y) {
    const seed = Math.abs(
        Math.floor(x * 17 + y * 31 + x * y * 7)
    );

    return options[seed % options.length];
}

// Desenha uma sombra simples no chão.
function drawShadow(ctx, x, y, width, height) {
    ctx.fillStyle = "#00000035";
    ctx.beginPath();

    ctx.ellipse(
        x,
        y,
        width,
        height,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();
}

// Desenha um sprite mantendo a proporção original.
function drawSprite(ctx, image, x, bottomY, width, height) {
    if (!image) return false;

    const aspectRatio = image.naturalWidth / image.naturalHeight;

    let drawWidth = width;
    let drawHeight = height;

    if (drawWidth / drawHeight > aspectRatio) {
        drawWidth = drawHeight * aspectRatio;
    } else {
        drawHeight = drawWidth / aspectRatio;
    }

    ctx.drawImage(
        image,
        x - drawWidth / 2,
        bottomY - drawHeight,
        drawWidth,
        drawHeight
    );

    return true;
}

// -----------------------------------------------------
// ÁRVORES
// -----------------------------------------------------

function drawTreeFallback(ctx, x, y, tileSize) {
    ctx.fillStyle = "#00000025";
    ctx.beginPath();

    ctx.ellipse(
        x,
        y + tileSize * 0.17,
        tileSize * 0.34,
        tileSize * 0.13,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = CONFIG.graphics.treeTrunk;

    ctx.fillRect(
        x - tileSize * 0.07,
        y - tileSize * 0.02,
        tileSize * 0.14,
        tileSize * 0.38
    );

    ctx.fillStyle = "#1e482b";
    ctx.beginPath();

    ctx.arc(
        x,
        y - tileSize * 0.08,
        tileSize * 0.37,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = CONFIG.graphics.treeColor;
    ctx.beginPath();

    ctx.arc(
        x - tileSize * 0.04,
        y - tileSize * 0.14,
        tileSize * 0.31,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = "#6a9b56";
    ctx.beginPath();

    ctx.arc(
        x - tileSize * 0.13,
        y - tileSize * 0.22,
        tileSize * 0.14,
        0,
        Math.PI * 2
    );

    ctx.fill();
}

// -----------------------------------------------------
// ARBUSTOS
// -----------------------------------------------------

function drawBushFallback(ctx, x, y, tileSize) {
    ctx.fillStyle = "#00000022";
    ctx.beginPath();

    ctx.ellipse(
        x,
        y + tileSize * 0.12,
        tileSize * 0.22,
        tileSize * 0.09,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = "#66833b";
    ctx.beginPath();
    ctx.arc(x, y, tileSize * 0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = CONFIG.graphics.bushColor;
    ctx.beginPath();

    ctx.arc(
        x - tileSize * 0.04,
        y - tileSize * 0.04,
        tileSize * 0.14,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = "#c7dc79";
    ctx.beginPath();

    ctx.arc(
        x + tileSize * 0.06,
        y - tileSize * 0.07,
        tileSize * 0.055,
        0,
        Math.PI * 2
    );

    ctx.fill();
}

// -----------------------------------------------------
// PEDRAS
// -----------------------------------------------------

function drawStoneFallback(ctx, x, y, tileSize) {
    const size = tileSize * 0.22;

    ctx.fillStyle = "#00000030";
    ctx.beginPath();

    ctx.ellipse(
        x,
        y + size * 0.55,
        size * 1.15,
        size * 0.4,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = "#747d7d";
    ctx.beginPath();

    ctx.moveTo(x - size, y + size * 0.45);
    ctx.lineTo(x - size * 0.65, y - size * 0.55);
    ctx.lineTo(x + size * 0.15, y - size);
    ctx.lineTo(x + size, y - size * 0.15);
    ctx.lineTo(x + size * 0.75, y + size * 0.65);

    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = CONFIG.graphics.stoneColor;
    ctx.beginPath();

    ctx.moveTo(x - size * 0.45, y - size * 0.25);
    ctx.lineTo(x + size * 0.15, y - size * 0.75);
    ctx.lineTo(x + size * 0.48, y - size * 0.20);

    ctx.closePath();
    ctx.fill();
}

// -----------------------------------------------------
// RECURSOS NATURAIS
// -----------------------------------------------------

export function drawResources(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    // Desenhar árvores.
    const treeVariants = [
        "treeOak",
        "treeOakSmall",
        "treePine",
        "treeAutumn"
    ];

    for (const tree of renderer.simulation.trees) {
        if (!tree.alive) continue;

        const x = offsetX + tree.x * tileSize;
        const y = offsetY + tree.y * tileSize;

        ctx.save();

        const treeName = chooseVariation(
            treeVariants,
            tree.x,
            tree.y
        );

        const treeImage = getSprite(treeName);

        if (treeImage) {
            drawShadow(
                ctx,
                x,
                y + tileSize * 0.28,
                tileSize * 0.40,
                tileSize * 0.14
            );

            drawSprite(
                ctx,
                treeImage,
                x,
                y + tileSize * 0.36,
                tileSize * 1.65,
                tileSize * 2.05
            );
        } else {
            drawTreeFallback(ctx, x, y, tileSize);
        }

        ctx.restore();
    }

    // Desenhar arbustos.
    const bushVariants = [
        "bushGreen",
        "bushBerries",
        "bushFlowers"
    ];

    for (const bush of renderer.simulation.bushes) {
        if (!bush.alive) continue;

        const x = offsetX + bush.x * tileSize;
        const y = offsetY + bush.y * tileSize;

        ctx.save();

        const bushName = chooseVariation(
            bushVariants,
            bush.x,
            bush.y
        );

        const bushImage = getSprite(bushName);

        if (bushImage) {
            drawShadow(
                ctx,
                x,
                y + tileSize * 0.15,
                tileSize * 0.25,
                tileSize * 0.09
            );

            drawSprite(
                ctx,
                bushImage,
                x,
                y + tileSize * 0.18,
                tileSize * 0.95,
                tileSize * 0.90
            );
        } else {
            drawBushFallback(ctx, x, y, tileSize);
        }

        ctx.restore();
    }

    // Desenhar pedras.
    const stoneVariants = [
        "rockLarge",
        "rockMedium",
        "rockSmall",
        "rockMossy"
    ];

    for (const stone of renderer.simulation.stones) {
        if (!stone.alive) continue;

        const x = offsetX + stone.x * tileSize;
        const y = offsetY + stone.y * tileSize;

        ctx.save();

        const stoneName = chooseVariation(
            stoneVariants,
            stone.x,
            stone.y
        );

        const stoneImage = getSprite(stoneName);

        if (stoneImage) {
            drawShadow(
                ctx,
                x,
                y + tileSize * 0.10,
                tileSize * 0.30,
                tileSize * 0.10
            );

            drawSprite(
                ctx,
                stoneImage,
                x,
                y + tileSize * 0.14,
                tileSize * 0.90,
                tileSize * 0.78
            );
        } else {
            drawStoneFallback(ctx, x, y, tileSize);
        }

        ctx.restore();
    }
}

// -----------------------------------------------------
// ÁRVORES FRUTÍFERAS
// -----------------------------------------------------

export function drawFruitPlants(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    for (const plant of renderer.simulation.fruitPlants) {
        if (!plant.alive) continue;

        const x = offsetX + plant.x * tileSize;
        const y = offsetY + plant.y * tileSize;

        ctx.save();

        const appleTree = getSprite("treeApple");

        if (appleTree) {
            drawShadow(
                ctx,
                x,
                y + tileSize * 0.28,
                tileSize * 0.40,
                tileSize * 0.14
            );

            drawSprite(
                ctx,
                appleTree,
                x,
                y + tileSize * 0.36,
                tileSize * 1.65,
                tileSize * 2.05
            );

            // Pequeno indicador visual de que há frutos disponíveis.
            if (plant.fruit > 0) {
                ctx.fillStyle = "#e34e4e";

                ctx.beginPath();
                ctx.arc(
                    x + tileSize * 0.32,
                    y - tileSize * 0.58,
                    Math.max(2, tileSize * 0.09),
                    0,
                    Math.PI * 2
                );

                ctx.fill();
            }
        } else {
            // Desenho anterior como alternativa.
            const size = tileSize * 0.42;

            ctx.fillStyle = "#00000030";
            ctx.beginPath();

            ctx.ellipse(
                x,
                y + size * 0.75,
                size * 0.9,
                size * 0.28,
                0,
                0,
                Math.PI * 2
            );

            ctx.fill();

            ctx.fillStyle = "#765039";

            ctx.fillRect(
                x - size * 0.10,
                y - size * 0.05,
                size * 0.20,
                size * 0.85
            );

            ctx.fillStyle = plant.fruit > 0
                ? "#4f8b3e"
                : "#47783a";

            ctx.beginPath();

            ctx.arc(
                x,
                y - size * 0.20,
                size * 0.62,
                0,
                Math.PI * 2
            );

            ctx.fill();

            ctx.fillStyle = "#78a94f";
            ctx.beginPath();

            ctx.arc(
                x - size * 0.18,
                y - size * 0.32,
                size * 0.34,
                0,
                Math.PI * 2
            );

            ctx.fill();

            if (plant.fruit > 0) {
                ctx.fillStyle = "#d95d52";

                for (const [fruitX, fruitY] of [
                    [-0.22, -0.18],
                    [0.18, -0.28],
                    [0.25, 0.02]
                ]) {
                    ctx.beginPath();

                    ctx.arc(
                        x + size * fruitX,
                        y + size * fruitY,
                        Math.max(1.5, size * 0.10),
                        0,
                        Math.PI * 2
                    );

                    ctx.fill();
                }
            }
        }

        ctx.restore();
    }
}
