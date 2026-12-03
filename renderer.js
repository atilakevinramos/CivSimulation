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

        this.minZoom = 0.5;
        this.maxZoom = 6.0;
        this.zoom = 1;

        this.cameraX = 0;
        this.cameraY = 0;

        this.isDragging = false;
        this.lastPointerX = 0;
        this.lastPointerY = 0;

        this.lastWorldDimensions = "";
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
    // ZOOM AUTOMÁTICO POR TAMANHO DO MUNDO
    // -----------------------------------------------------

    getRecommendedZoom() {
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;

        if (!width || !height) return 1;

        const referenceTileSize = Math.min(
            width / 60,
            height / 40
        );

        const currentTileSize = Math.min(
            width / this.simulation.width,
            height / this.simulation.height
        );

        if (!currentTileSize) return 1;

        let recommendedZoom =
            referenceTileSize / currentTileSize;

        if (
            this.simulation.width >= 180 ||
            this.simulation.height >= 150
        ) {
            recommendedZoom *= 1.35;
        } else if (
            this.simulation.width >= 150 ||
            this.simulation.height >= 130
        ) {
            recommendedZoom *= 1.25;
        }

        return Math.max(
            1,
            Math.min(this.maxZoom, recommendedZoom)
        );
    }

    updateZoomForWorld() {
        const dimensions =
            `${this.simulation.width}x${this.simulation.height}`;

        if (dimensions === this.lastWorldDimensions) {
            return;
        }

        this.lastWorldDimensions = dimensions;

        this.zoom = this.getRecommendedZoom();

        this.cameraX = 0;
        this.cameraY = 0;

        if (this.updateZoomControls) {
            this.updateZoomControls();
        }
    }

    // -----------------------------------------------------
    // CONTROLE DE ZOOM
    // -----------------------------------------------------

    setZoom(value) {
        this.zoom = Math.max(
            this.minZoom,
            Math.min(this.maxZoom, value)
        );

        this.drawWorld(0);

        return this.zoom;
    }

    resetZoom() {
        this.zoom = this.getRecommendedZoom();

        this.drawWorld(0);

        if (this.updateZoomControls) {
            this.updateZoomControls();
        }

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

        this.updateZoomForWorld();

        this.ctx.clearRect(0, 0, width, height);

        this.ctx.save();

        this.ctx.translate(
            width / 2 + this.cameraX,
            height / 2 + this.cameraY
        );

        this.ctx.scale(this.zoom, this.zoom);

        this.ctx.translate(
            -width / 2,
            -height / 2
        );

        if (this.terrainCanvas.width > 0) {
            this.ctx.drawImage(this.terrainCanvas, 0, 0);
        }

        const layout = this.getMapLayout();

        drawCityRoads(this, layout);

        this.drawWater(layout);
        this.drawResources(layout);
        this.drawFruitPlants(layout);
        this.drawHouses(layout);
        this.drawWarehouses(layout);
        this.drawInhabitants(layout, interpolation);

        // Efeitos temporários das catástrofes.
        this.drawDisasterEffects(layout);

        drawDayNight(this, layout);
        drawLampPosts(this, layout);

        this.ctx.restore();
    }

    // -----------------------------------------------------
    // EFEITOS VISUAIS DAS CATÁSTROFES
    // -----------------------------------------------------

    drawDisasterEffects(layout) {
        const effects = this.simulation.disasterEffects || [];

        if (effects.length === 0) return;

        const ctx = this.ctx;
        const tileSize = layout.tileSize;

        for (const effect of effects) {
            const progress = Math.max(
                0,
                effect.remainingTicks / effect.totalTicks
            );

            const centerX =
                layout.offsetX + effect.x * tileSize;

            const centerY =
                layout.offsetY + effect.y * tileSize;

            const radius = effect.radius * tileSize;

            const isMeteor = effect.type === "meteor";

            ctx.save();

            ctx.globalAlpha = Math.min(0.65, progress);

            ctx.beginPath();
            ctx.arc(
                centerX,
                centerY,
                radius,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = isMeteor
                ? "#d65b35"
                : "#55a9d1";

            ctx.fill();

            ctx.globalAlpha = Math.min(0.95, progress);

            ctx.lineWidth = Math.max(2, tileSize * 0.12);

            ctx.strokeStyle = isMeteor
                ? "#ffb05c"
                : "#b7ecff";

            ctx.stroke();

            ctx.beginPath();
            ctx.arc(
                centerX,
                centerY,
                radius * 0.55,
                0,
                Math.PI * 2
            );

            ctx.strokeStyle = isMeteor
                ? "#ffe0a0"
                : "#e1faff";

            ctx.lineWidth = Math.max(1, tileSize * 0.07);
            ctx.stroke();

            ctx.restore();
        }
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