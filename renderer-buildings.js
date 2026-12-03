
import { CONFIG } from "./data.js";

export function drawHouses(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    for (const house of renderer.simulation.houses) {
        const x = offsetX + house.x * tileSize;
        const y = offsetY + house.y * tileSize;

        // 10% maior que o tamanho usado na versão anterior.
        const size = tileSize * 0.9625;

        ctx.save();

        // Sombra da construção.
        ctx.fillStyle = "#00000035";
        ctx.beginPath();
        ctx.ellipse(
            x,
            y + size * 0.35,
            size * 0.55,
            size * 0.18,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // Paredes.
        const wallGradient = ctx.createLinearGradient(
            x - size * 0.35,
            y,
            x + size * 0.35,
            y
        );

        wallGradient.addColorStop(0, "#806044");
        wallGradient.addColorStop(0.5, "#b58b5c");
        wallGradient.addColorStop(1, "#78543c");

        ctx.fillStyle = wallGradient;
        ctx.fillRect(
            x - size * 0.36,
            y - size * 0.05,
            size * 0.72,
            size * 0.53
        );

        // Telhado.
        ctx.fillStyle = "#754c35";
        ctx.beginPath();

        ctx.moveTo(x - size * 0.53, y);
        ctx.lineTo(x, y - size * 0.61);
        ctx.lineTo(x + size * 0.53, y);

        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = CONFIG.graphics.houseColor;
        ctx.beginPath();

        ctx.moveTo(x - size * 0.44, y - size * 0.02);
        ctx.lineTo(x, y - size * 0.53);
        ctx.lineTo(x + size * 0.44, y - size * 0.02);

        ctx.closePath();
        ctx.fill();

        // Porta.
        ctx.fillStyle = "#493326";
        ctx.fillRect(
            x - size * 0.09,
            y + size * 0.18,
            size * 0.18,
            size * 0.30
        );

        // Janela.
        ctx.fillStyle = "#e5c77d";
        ctx.fillRect(
            x + size * 0.19,
            y + size * 0.10,
            size * 0.10,
            size * 0.10
        );

        ctx.strokeStyle = "#674a34";
        ctx.lineWidth = Math.max(1, size * 0.025);
        ctx.strokeRect(
            x + size * 0.19,
            y + size * 0.10,
            size * 0.10,
            size * 0.10
        );

        ctx.restore();
    }
}

export function drawWarehouses(renderer, layout) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    for (const warehouse of renderer.simulation.warehouses) {
        const x = offsetX + warehouse.x * tileSize;
        const y = offsetY + warehouse.y * tileSize;
        const size = tileSize * 1.15;

        ctx.save();

        // Sombra.
        ctx.fillStyle = "#00000040";
        ctx.beginPath();
        ctx.ellipse(
            x,
            y + size * 0.34,
            size * 0.68,
            size * 0.22,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // Paredes.
        ctx.fillStyle = "#9a7549";
        ctx.fillRect(
            x - size * 0.48,
            y - size * 0.02,
            size * 0.96,
            size * 0.48
        );

        // Telhado.
        ctx.fillStyle = "#65452f";
        ctx.beginPath();
        ctx.moveTo(x - size * 0.58, y);
        ctx.lineTo(x, y - size * 0.56);
        ctx.lineTo(x + size * 0.58, y);
        ctx.closePath();
        ctx.fill();

        // Porta.
        ctx.fillStyle = "#d6b477";
        ctx.fillRect(
            x - size * 0.15,
            y + size * 0.17,
            size * 0.30,
            size * 0.29
        );

        ctx.fillStyle = "#4a3326";
        ctx.fillRect(
            x - size * 0.07,
            y + size * 0.24,
            size * 0.14,
            size * 0.22
        );

        // Identificação.
        ctx.fillStyle = "#f0d28a";
        ctx.font = `bold ${Math.max(7, tileSize * 0.28)}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("ARMAZÉM", x, y - size * 0.62);

        ctx.restore();
    }
}
