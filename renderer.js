import {
    drawTerrainCache as renderTerrainCache,
    drawWater as renderWater
} from "./renderer-terrain.js";

import {
    drawResources as renderResources,
    drawFruitPlants as renderFruitPlants
} from "./renderer-resources.js";

import {
    drawHouses as renderHouses,
    drawWarehouses as renderWarehouses
} from "./renderer-buildings.js";

import {
    drawInhabitants as renderInhabitants
} from "./renderer-inhabitants.js";

import { assetsReady } from "./renderer-assets.js";

export class WorldRenderer {
    constructor(canvas, simulation) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.simulation = simulation;

        // Zoom inicial: 100%.
        this.zoom = 1;

        this.terrainCanvas = document.createElement("canvas");
        this.terrainCtx = this.terrainCanvas.getContext("2d");

        // Quando os sprites terminarem de carregar,
        // redesenha o terreno e o mundo.
        assetsReady.then(() => {
            this.drawTerrainCache();
            this.drawWorld(0);
        });
    }

    // -----------------------------------------------------
    // CONTROLE DE ZOOM
    // -----------------------------------------------------

    setZoom(value) {
        // Limita o zoom entre 50% e 300%.
        this.zoom = Math.max(0.5, Math.min(3, value));

        this.drawWorld(0);

        return this.zoom;
    }

    getZoomPercentage() {
        return Math.round(this.zoom * 100);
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

        // Mantém os pixels dos sprites nítidos.
        this.ctx.imageSmoothingEnabled = false;

        this.terrainCanvas.width = Math.floor(rect.width);
        this.terrainCanvas.height = Math.floor(rect.height);

        this.terrainCtx = this.terrainCanvas.getContext("2d");
        this.terrainCtx.imageSmoothingEnabled = false;

        this.drawTerrainCache();
        this.drawWorld(0);
    }

    // -----------------------------------------------------
    // TERRENO
    // -----------------------------------------------------

    drawTerrainCache() {
        renderTerrainCache(this);
    }

    // -----------------------------------------------------
    // DESENHO GERAL
    // -----------------------------------------------------

    drawWorld(interpolation = 0) {
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;

        if (!width || !height) return;

        // Limpa a tela antes de aplicar o zoom.
        this.ctx.clearRect(0, 0, width, height);

        // O zoom é aplicado somente à renderização.
        // A simulação continua usando as coordenadas originais.
        this.ctx.save();

        this.ctx.translate(width / 2, height / 2);
        this.ctx.scale(this.zoom, this.zoom);
        this.ctx.translate(-width / 2, -height / 2);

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

        this.ctx.restore();
    }

    // -----------------------------------------------------
    // ÁGUA
    // -----------------------------------------------------

    drawWater(layout) {
        renderWater(this, layout);
    }

    // -----------------------------------------------------
    // RECURSOS NATURAIS
    // -----------------------------------------------------

    drawResources(layout) {
        renderResources(this, layout);
    }

    // -----------------------------------------------------
    // CASAS
    // -----------------------------------------------------

    drawHouses(layout) {
        renderHouses(this, layout);
    }

    // -----------------------------------------------------
    // ÁRVORES FRUTÍFERAS
    // -----------------------------------------------------

    drawFruitPlants(layout) {
        renderFruitPlants(this, layout);
    }

    // -----------------------------------------------------
    // ARMAZÉNS
    // -----------------------------------------------------

    drawWarehouses(layout) {
        renderWarehouses(this, layout);
    }

    // -----------------------------------------------------
    // HABITANTES E FACÇÕES
    // -----------------------------------------------------

    drawInhabitants(layout, interpolation = 0) {
        renderInhabitants(this, layout, interpolation);
    }
}