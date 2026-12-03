
import {
    drawTerrainCache as renderTerrainCache,
    drawWater as renderWater
} from "./renderer-terrain.js";

import {
    drawCityRoads
} from "./renderer-cities.js";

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

import {
    drawDayNight,
    drawLampPosts
} from "./renderer-lighting.js";

import { assetsReady } from "./renderer-assets.js";

export class WorldRenderer {
    constructor(canvas, simulation) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.simulation = simulation;

        // Zoom inicial.
        this.zoom = 1;

        // Posição da câmera.
        this.cameraX = 0;
        this.cameraY = 0;

        // Controle de arraste.
        this.isDragging = false;
        this.lastPointerX = 0;
        this.lastPointerY = 0;

        // Estado visual do ciclo dia e noite.
        this.dayNightState = null;

        this.canvas.style.cursor = "grab";
        this.canvas.style.touchAction = "none";

        this.setupCameraControls();

        this.terrainCanvas = document.createElement("canvas");
        this.terrainCtx = this.terrainCanvas.getContext("2d");

        assetsReady.then(() => {
            this.drawTerrainCache();
            this.drawWorld(0);
        });
    }

    // -----------------------------------------------------
    // CONTROLE DE ZOOM
    // -----------------------------------------------------

    setZoom(value) {
        this.zoom = Math.max(0.5, Math.min(3, value));

        this.drawWorld(0);

        return this.zoom;
    }

    getZoomPercentage() {
        return Math.round(this.zoom * 100);
    }

    // -----------------------------------------------------
    // CONTROLE DA CÂMERA
    // -----------------------------------------------------

    setupCameraControls() {
        this.canvas.addEventListener("pointerdown", event => {
            if (event.button !== 0) return;

            this.isDragging = true;

            this.lastPointerX = event.clientX;
            this.lastPointerY = event.clientY;

            this.canvas.style.cursor = "grabbing";

            this.canvas.setPointerCapture(event.pointerId);

            event.preventDefault();
        });

        this.canvas.addEventListener("pointermove", event => {
            if (!this.isDragging) return;

            const deltaX = event.clientX - this.lastPointerX;
            const deltaY = event.clientY - this.lastPointerY;

            this.cameraX += deltaX;
            this.cameraY += deltaY;

            this.lastPointerX = event.clientX;
            this.lastPointerY = event.clientY;

            this.drawWorld(0);
        });

        const stopDragging = () => {
            this.isDragging = false;
            this.canvas.style.cursor = "grab";
        };

        this.canvas.addEventListener("pointerup", stopDragging);
        this.canvas.addEventListener("pointercancel", stopDragging);
        this.canvas.addEventListener("lostpointercapture", stopDragging);

        // Dois cliques no mapa centralizam novamente a câmera.
        this.canvas.addEventListener("dblclick", () => {
            this.resetCamera();
        });
    }

    resetCamera() {
        this.cameraX = 0;
        this.cameraY = 0;

        this.drawWorld(0);
    }

    // -----------------------------------------------------
    // LAYOUT DO MAPA
    // -----------------------------------------------------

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

    // -----------------------------------------------------
    // REDIMENSIONAMENTO
    // -----------------------------------------------------

    resizeCanvas() {
        const rect = this.canvas.getBoundingClientRect();

        if (!rect.width || !rect.height) return;

        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

        this.canvas.width = Math.floor(rect.width * pixelRatio);
        this.canvas.height = Math.floor(rect.height * pixelRatio);

        this.ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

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

        this.ctx.clearRect(0, 0, width, height);

        this.ctx.save();

        // Centraliza o zoom e aplica a movimentação da câmera.
        this.ctx.translate(
            width / 2 + this.cameraX,
            height / 2 + this.cameraY
        );

        this.ctx.scale(this.zoom, this.zoom);

        this.ctx.translate(
            -width / 2,
            -height / 2
        );

        // Terreno.
        if (this.terrainCanvas.width > 0) {
            this.ctx.drawImage(this.terrainCanvas, 0, 0);
        }

        const layout = this.getMapLayout();

        // RUAS DAS CIDADES.
        // Precisam ficar sobre o terreno e abaixo dos demais objetos.
        drawCityRoads(this, layout);

        // Elementos do mundo.
        this.drawWater(layout);
        this.drawResources(layout);
        this.drawFruitPlants(layout);
        this.drawHouses(layout);
        this.drawWarehouses(layout);
        this.drawInhabitants(layout, interpolation);

        // Ciclo dia e noite.
        // Escurece o cenário sem alterar os elementos da simulação.
        drawDayNight(this, layout);

        // Postes e iluminação local.
        // São desenhados depois do escurecimento para que
        // suas luzes permaneçam visíveis durante a noite.
        drawLampPosts(this, layout);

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
