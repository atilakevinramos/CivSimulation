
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

        // Limites de zoom.
        this.minZoom = 0.5;
        this.maxZoom = 6.0;

        // Zoom inicial.
        this.zoom = 1;

        // Posição da câmera.
        this.cameraX = 0;
        this.cameraY = 0;

        // Controle de arraste.
        this.isDragging = false;
        this.lastPointerX = 0;
        this.lastPointerY = 0;

        // Guarda o tamanho do último mundo configurado.
        this.lastWorldDimensions = "";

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
    // ZOOM AUTOMÁTICO POR TAMANHO DO MUNDO
    // -----------------------------------------------------

    getRecommendedZoom() {
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;

        if (!width || !height) return 1;

        // Referência: tamanho dos tiles no mapa pequeno.
        const referenceTileSize = Math.min(
            width / 60,
            height / 40
        );

        // Tamanho dos tiles no mundo atual.
        const currentTileSize = Math.min(
            width / this.simulation.width,
            height / this.simulation.height
        );

        if (!currentTileSize) return 1;

        // Zoom necessário para manter o tamanho visual
        // dos personagens equivalente ao mapa pequeno.
        let recommendedZoom =
            referenceTileSize / currentTileSize;

        // Ajustes adicionais para os mapas maiores.
        // O mapa médio permanece exatamente como estava.
        if (
            this.simulation.width >= 180 ||
            this.simulation.height >= 150
        ) {
            // Mapa enorme: 35% a mais de zoom.
            recommendedZoom *= 1.35;
        } else if (
            this.simulation.width >= 150 ||
            this.simulation.height >= 130
        ) {
            // Mapa grande: 25% a mais de zoom.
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

        // Só ajusta quando um novo mundo é criado
        // ou quando suas dimensões mudam.
        if (dimensions === this.lastWorldDimensions) {
            return;
        }

        this.lastWorldDimensions = dimensions;

        this.zoom = this.getRecommendedZoom();

        // Centraliza a câmera no novo mundo.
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

        // Ajusta o zoom automaticamente quando muda o mundo.
        this.updateZoomForWorld();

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
        drawCityRoads(this, layout);

        // Elementos do mundo.
        this.drawWater(layout);
        this.drawResources(layout);
        this.drawFruitPlants(layout);
        this.drawHouses(layout);
        this.drawWarehouses(layout);
        this.drawInhabitants(layout, interpolation);

        // Ciclo dia e noite.
        drawDayNight(this, layout);

        // Postes e iluminação local.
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
