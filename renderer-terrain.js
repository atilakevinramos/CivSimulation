
import { CONFIG } from "./data.js";

export function drawTerrainCache(renderer) {
    const width = renderer.terrainCanvas.width;
    const height = renderer.terrainCanvas.height;

    if (!width || !height) return;

    renderer.terrainCtx.clearRect(0, 0, width, height);

    const layout = renderer.getMapLayout();
    const { tileSize, offsetX, offsetY } = layout;
    const colors = CONFIG.graphics.grassColors;

    for (let y = 0; y < renderer.simulation.height; y++) {
        for (let x = 0; x < renderer.simulation.width; x++) {
            const index = (x * 17 + y * 31 + x * y) % colors.length;

            const px = offsetX + x * tileSize;
            const py = offsetY + y * tileSize;

            renderer.terrainCtx.fillStyle = colors[index];

            renderer.terrainCtx.fillRect(
                px,
                py,
                tileSize + 0.5,
                tileSize + 0.5
            );

            // Pequenas manchas de vegetação.
            if ((x * 7 + y * 13) % 23 === 0) {
                renderer.terrainCtx.fillStyle = "#ffffff12";

                renderer.terrainCtx.beginPath();
                renderer.terrainCtx.arc(
                    px + tileSize * 0.3,
                    py + tileSize * 0.3,
                    Math.max(1, tileSize * 0.08),
                    0,
                    Math.PI * 2
                );
                renderer.terrainCtx.fill();
            }

            // Detalhes discretos no chão.
            if ((x * 19 + y * 11) % 37 === 0) {
                renderer.terrainCtx.fillStyle = "#263f2a35";
                renderer.terrainCtx.fillRect(
                    px + tileSize * 0.65,
                    py + tileSize * 0.7,
                    Math.max(1, tileSize * 0.12),
                    Math.max(1, tileSize * 0.06)
                );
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
