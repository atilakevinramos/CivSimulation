
import { CONFIG } from "./data.js";
import { getSprite } from "./renderer-assets.js";

export function drawTerrainCache(renderer) {
    const width = renderer.terrainCanvas.width;
    const height = renderer.terrainCanvas.height;

    if (!width || !height) return;

    const ctx = renderer.terrainCtx;

    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;

    const layout = renderer.getMapLayout();
    const { tileSize, offsetX, offsetY } = layout;

    const colors = CONFIG.graphics.grassColors;
    const groundTileset = getSprite("ground");

    for (let y = 0; y < renderer.simulation.height; y++) {
        for (let x = 0; x < renderer.simulation.width; x++) {
            const px = offsetX + x * tileSize;
            const py = offsetY + y * tileSize;

            // Escolha determinística para evitar que o chão
            // fique mudando de aparência a cada redesenho.
            const variation = Math.abs(
                (x * 17 + y * 31 + x * y) % 4
            );

            if (groundTileset) {
                // O tileset possui 16 colunas de tiles de 16x16.
                const sourceX = variation * 16;
                const sourceY = 0;

                ctx.drawImage(
                    groundTileset,
                    sourceX,
                    sourceY,
                    16,
                    16,
                    px,
                    py,
                    tileSize + 0.5,
                    tileSize + 0.5
                );
            } else {
                // Alternativa caso a imagem não esteja disponível.
                const colorIndex = variation % colors.length;

                ctx.fillStyle = colors[colorIndex];

                ctx.fillRect(
                    px,
                    py,
                    tileSize + 0.5,
                    tileSize + 0.5
                );

                if ((x * 7 + y * 13) % 23 === 0) {
                    ctx.fillStyle = "#ffffff12";

                    ctx.beginPath();
                    ctx.arc(
                        px + tileSize * 0.3,
                        py + tileSize * 0.3,
                        Math.max(1, tileSize * 0.08),
                        0,
                        Math.PI * 2
                    );
                    ctx.fill();
                }

                if ((x * 19 + y * 11) % 37 === 0) {
                    ctx.fillStyle = "#263f2a35";

                    ctx.fillRect(
                        px + tileSize * 0.65,
                        py + tileSize * 0.7,
                        Math.max(1, tileSize * 0.12),
                        Math.max(1, tileSize * 0.06)
                    );
                }
            }
        }
    }
}

// -----------------------------------------------------
// ÁGUA ANIMADA
// -----------------------------------------------------

export function drawWater(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    const waterTileset = getSprite("water");

    // O arquivo possui quatro quadros de animação.
    // Cada quadro ocupa uma faixa de 16 pixels de altura.
    const animationSpeed = 280;
    const animationFrame = Math.floor(
        performance.now() / animationSpeed
    ) % 4;

    for (let index = 0; index < renderer.simulation.waterSources.length; index++) {
        const source = renderer.simulation.waterSources[index];

        const x = offsetX + source.x * tileSize;
        const y = offsetY + source.y * tileSize;
        const radius = source.radius * tileSize;

        const ellipseWidth = radius * 1.3;
        const ellipseHeight = radius * 0.9;

        ctx.save();

        // -------------------------------------------------
        // FORMATO E SOMBRA DO LAGO
        // -------------------------------------------------

        ctx.shadowColor = "#1b536d88";
        ctx.shadowBlur = tileSize * 0.35;

        const waterGradient = ctx.createRadialGradient(
            x - radius * 0.3,
            y - radius * 0.3,
            radius * 0.1,
            x,
            y,
            radius * 1.4
        );

        waterGradient.addColorStop(0, "#77b8c5");
        waterGradient.addColorStop(0.5, CONFIG.graphics.waterColor);
        waterGradient.addColorStop(1, "#315d70");

        ctx.fillStyle = waterGradient;
        ctx.beginPath();

        ctx.ellipse(
            x,
            y,
            ellipseWidth,
            ellipseHeight,
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.shadowBlur = 0;

        // -------------------------------------------------
        // TEXTURA ANIMADA DO ASSET
        // -------------------------------------------------

        if (waterTileset) {
            ctx.save();

            // Limita o tileset ao formato do lago.
            ctx.beginPath();

            ctx.ellipse(
                x,
                y,
                ellipseWidth,
                ellipseHeight,
                -0.2,
                0,
                Math.PI * 2
            );

            ctx.clip();

            ctx.globalAlpha = 0.72;
            ctx.imageSmoothingEnabled = false;

            const tileWorldSize = Math.max(8, tileSize);
            const startX = x - ellipseWidth;
            const startY = y - ellipseHeight;

            const endX = x + ellipseWidth;
            const endY = y + ellipseHeight;

            const firstTileX = Math.floor(startX / tileWorldSize);
            const firstTileY = Math.floor(startY / tileWorldSize);
            const lastTileX = Math.ceil(endX / tileWorldSize);
            const lastTileY = Math.ceil(endY / tileWorldSize);

            for (let tileY = firstTileY; tileY < lastTileY; tileY++) {
                for (let tileX = firstTileX; tileX < lastTileX; tileX++) {
                    const drawX = tileX * tileWorldSize;
                    const drawY = tileY * tileWorldSize;

                    // Mantém o mesmo tile de água para criar
                    // uma superfície uniforme e sem emendas
                    // entre diferentes tipos de terreno.
                    const sourceX = 0;
                    const sourceY = animationFrame * 16;

                    ctx.drawImage(
                        waterTileset,
                        sourceX,
                        sourceY,
                        16,
                        16,
                        drawX,
                        drawY,
                        tileWorldSize + 1,
                        tileWorldSize + 1
                    );
                }
            }

            ctx.restore();

            // Camada de cor para harmonizar o asset
            // com as cores originais da água.
            ctx.save();

            ctx.beginPath();

            ctx.ellipse(
                x,
                y,
                ellipseWidth,
                ellipseHeight,
                -0.2,
                0,
                Math.PI * 2
            );

            ctx.clip();

            const tintGradient = ctx.createRadialGradient(
                x - radius * 0.25,
                y - radius * 0.2,
                radius * 0.1,
                x,
                y,
                radius * 1.3
            );

            tintGradient.addColorStop(0, "#77b8c522");
            tintGradient.addColorStop(0.65, "#315d7028");
            tintGradient.addColorStop(1, "#173e502e");

            ctx.fillStyle = tintGradient;

            ctx.beginPath();

            ctx.ellipse(
                x,
                y,
                ellipseWidth,
                ellipseHeight,
                -0.2,
                0,
                Math.PI * 2
            );

            ctx.fill();

            ctx.restore();
        }

        // -------------------------------------------------
        // CONTORNO SUAVE DO LAGO
        // -------------------------------------------------

        ctx.strokeStyle = "#a4d9df88";
        ctx.lineWidth = Math.max(1, tileSize * 0.035);

        ctx.beginPath();

        ctx.ellipse(
            x,
            y,
            radius * 0.85,
            radius * 0.55,
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.stroke();

        // -------------------------------------------------
        // REFLEXOS ANIMADOS
        // -------------------------------------------------

        const time = performance.now() / 1000;
        const phase = time * 1.3 + index * 1.7;

        const reflectionX = x + Math.sin(phase) * radius * 0.28;
        const reflectionY = y + Math.cos(phase * 0.8) * radius * 0.12;

        const reflectionAlpha = 0.35 + (
            Math.sin(phase * 1.5) + 1
        ) * 0.12;

        ctx.fillStyle = `rgba(208, 241, 237, ${reflectionAlpha})`;

        ctx.beginPath();

        ctx.ellipse(
            reflectionX,
            reflectionY,
            radius * 0.24,
            Math.max(1, tileSize * 0.055),
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.fill();

        // Segundo reflexo menor.
        ctx.fillStyle = "#d0f1ed66";

        ctx.beginPath();

        ctx.ellipse(
            x - Math.sin(phase * 0.7) * radius * 0.35,
            y + Math.cos(phase) * radius * 0.2,
            radius * 0.12,
            Math.max(1, tileSize * 0.035),
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.restore();
    }
}
