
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

export function drawWater(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    for (const source of renderer.simulation.waterSources) {
        const x = offsetX + source.x * tileSize;
        const y = offsetY + source.y * tileSize;
        const radius = source.radius * tileSize;

        ctx.save();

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
            radius * 1.3,
            radius * 0.9,
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.shadowBlur = 0;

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

        ctx.fillStyle = "#d0f1ed88";
        ctx.beginPath();

        ctx.ellipse(
            x - radius * 0.25,
            y - radius * 0.18,
            radius * 0.35,
            radius * 0.12,
            -0.2,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.restore();
    }
}
