
import { CONFIG } from "./data.js";

export function drawResources(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    // Árvores.
    for (const tree of renderer.simulation.trees) {
        if (!tree.alive) continue;

        const x = offsetX + tree.x * tileSize;
        const y = offsetY + tree.y * tileSize;

        ctx.save();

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

        ctx.restore();
    }

    // Arbustos.
    for (const bush of renderer.simulation.bushes) {
        if (!bush.alive) continue;

        const x = offsetX + bush.x * tileSize;
        const y = offsetY + bush.y * tileSize;

        ctx.save();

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

        ctx.restore();
    }

    // Pedras.
    for (const stone of renderer.simulation.stones) {
        if (!stone.alive) continue;

        const x = offsetX + stone.x * tileSize;
        const y = offsetY + stone.y * tileSize;
        const size = tileSize * 0.22;

        ctx.save();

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

        ctx.restore();
    }
}

export function drawFruitPlants(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    for (const plant of renderer.simulation.fruitPlants) {
        if (!plant.alive) continue;

        const x = offsetX + plant.x * tileSize;
        const y = offsetY + plant.y * tileSize;
        const size = tileSize * 0.42;

        ctx.save();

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

        ctx.fillStyle = plant.fruit > 0 ? "#4f8b3e" : "#47783a";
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

        // Frutas vermelhas indicam que a árvore está pronta para colher.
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

        ctx.restore();
    }
}
