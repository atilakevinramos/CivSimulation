import { CONFIG } from "./data.js";

export class WorldRenderer {
    constructor(canvas, simulation) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.simulation = simulation;

        this.terrainCanvas = document.createElement("canvas");
        this.terrainCtx = this.terrainCanvas.getContext("2d");
    }

    getMapLayout() {
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;

        const tileSize = Math.min(
            width / this.simulation.width,
            height / this.simulation.height
        );

        const mapWidth = tileSize * this.simulation.width;
        const mapHeight = tileSize * this.simulation.height;

        return {
            tileSize,
            offsetX: (width - mapWidth) / 2,
            offsetY: (height - mapHeight) / 2
        };
    }

    resizeCanvas() {
        const rect = this.canvas.getBoundingClientRect();

        if (!rect.width || !rect.height) return;

        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

        this.canvas.width = Math.floor(rect.width * pixelRatio);
        this.canvas.height = Math.floor(rect.height * pixelRatio);

        this.ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        this.terrainCanvas.width = Math.floor(rect.width);
        this.terrainCanvas.height = Math.floor(rect.height);

        this.terrainCtx = this.terrainCanvas.getContext("2d");

        this.drawTerrainCache();
        this.drawWorld(0);
    }

    // -----------------------------------------------------
    // TERRENO
    // -----------------------------------------------------

    drawTerrainCache() {
        const width = this.terrainCanvas.width;
        const height = this.terrainCanvas.height;

        if (!width || !height) return;

        this.terrainCtx.clearRect(0, 0, width, height);

        const layout = this.getMapLayout();
        const { tileSize, offsetX, offsetY } = layout;
        const colors = CONFIG.graphics.grassColors;

        for (let y = 0; y < this.simulation.height; y++) {
            for (let x = 0; x < this.simulation.width; x++) {
                const index = (x * 17 + y * 31 + x * y) % colors.length;

                const px = offsetX + x * tileSize;
                const py = offsetY + y * tileSize;

                this.terrainCtx.fillStyle = colors[index];

                this.terrainCtx.fillRect(
                    px,
                    py,
                    tileSize + 0.5,
                    tileSize + 0.5
                );

                // Pequenas manchas de vegetação.
                if ((x * 7 + y * 13) % 23 === 0) {
                    this.terrainCtx.fillStyle = "#ffffff12";

                    this.terrainCtx.beginPath();
                    this.terrainCtx.arc(
                        px + tileSize * 0.3,
                        py + tileSize * 0.3,
                        Math.max(1, tileSize * 0.08),
                        0,
                        Math.PI * 2
                    );
                    this.terrainCtx.fill();
                }

                // Detalhes discretos no chão.
                if ((x * 19 + y * 11) % 37 === 0) {
                    this.terrainCtx.fillStyle = "#263f2a35";
                    this.terrainCtx.fillRect(
                        px + tileSize * 0.65,
                        py + tileSize * 0.7,
                        Math.max(1, tileSize * 0.12),
                        Math.max(1, tileSize * 0.06)
                    );
                }
            }
        }
    }

    // -----------------------------------------------------
    // DESENHO GERAL
    // -----------------------------------------------------

    drawWorld(interpolation = 0) {
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;

        if (!width || !height) return;

        this.ctx.clearRect(0, 0, width, height);

        // O terreno não precisa ser redesenhado a cada quadro.
        if (this.terrainCanvas.width > 0) {
            this.ctx.drawImage(this.terrainCanvas, 0, 0);
        }

        const layout = this.getMapLayout();

        this.drawWater(layout);
        this.drawResources(layout);
        this.drawFruitPlants(layout);
        this.drawHouses(layout);
        this.drawWarehouses(layout);
        this.drawInhabitants(layout, interpolation);
    }

    // -----------------------------------------------------
    // ÁGUA
    // -----------------------------------------------------

    drawWater(layout) {
        const { tileSize, offsetX, offsetY } = layout;
        const ctx = this.ctx;

        for (const source of this.simulation.waterSources) {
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

    // -----------------------------------------------------
    // RECURSOS
    // -----------------------------------------------------

    drawResources(layout) {
        const { tileSize, offsetX, offsetY } = layout;
        const ctx = this.ctx;

        // Árvores.
        for (const tree of this.simulation.trees) {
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
        for (const bush of this.simulation.bushes) {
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
        for (const stone of this.simulation.stones) {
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

    // -----------------------------------------------------
    // CASAS
    // -----------------------------------------------------

    drawHouses(layout) {
        const { tileSize, offsetX, offsetY } = layout;
        const ctx = this.ctx;

        for (const house of this.simulation.houses) {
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

    // -----------------------------------------------------
    // ÁRVORES FRUTÍFERAS CULTIVADAS
    // -----------------------------------------------------

    drawFruitPlants(layout) {
        const { tileSize, offsetX, offsetY } = layout;
        const ctx = this.ctx;

        for (const plant of this.simulation.fruitPlants) {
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

    // -----------------------------------------------------
    // ARMAZÉNS
    // -----------------------------------------------------

    drawWarehouses(layout) {
        const { tileSize, offsetX, offsetY } = layout;
        const ctx = this.ctx;

        for (const warehouse of this.simulation.warehouses) {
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

    // -----------------------------------------------------
    // HABITANTES E FACÇÕES
    // -----------------------------------------------------

    drawInhabitants(layout, interpolation = 0) {
        const { tileSize, offsetX, offsetY } = layout;
        const ctx = this.ctx;

        const factionById = new Map();

        for (const faction of this.simulation.factions) {
            factionById.set(faction.id, faction);
        }

        for (const person of this.simulation.population) {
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
                y + radius * 1.05,
                radius * 1.05,
                radius * 0.38,
                0,
                0,
                Math.PI * 2
            );

            ctx.fill();

            // Identificação visual da facção.
            if (faction) {
                ctx.strokeStyle = faction.color;
                ctx.lineWidth = Math.max(2, tileSize * 0.09);

                ctx.beginPath();
                ctx.arc(
                    x,
                    y + radius * 0.35,
                    radius * 1.15,
                    0,
                    Math.PI * 2
                );
                ctx.stroke();
            }

            // Cabeça.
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

            // Corpo.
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

            // Pernas.
            ctx.fillStyle = "#403a32";
            ctx.beginPath();

            ctx.arc(
                x - radius * 0.35,
                y + radius * 1.25,
                radius * 0.20,
                0,
                Math.PI * 2
            );

            ctx.arc(
                x + radius * 0.35,
                y + radius * 1.25,
                radius * 0.20,
                0,
                Math.PI * 2
            );

            ctx.fill();

            // Pequeno indicador de grupo.
            if (faction && tileSize >= 10) {
                ctx.fillStyle = faction.color;
                ctx.beginPath();
                ctx.arc(
                    x + radius * 0.72,
                    y - radius * 0.75,
                    Math.max(2, tileSize * 0.10),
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
                    y - radius * 1.35
                );
            }

            ctx.restore();
        }
    }
}