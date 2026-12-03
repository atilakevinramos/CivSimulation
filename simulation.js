
import { CONFIG, PERSONALITIES, NAMES, WORLD_SIZES } from "./data.js";

import {
    updateNeeds,
    makeDecision,
    findWater,
    eat,
    findResource,
    movePerson,
    depositResources
} from "./simulation-behavior.js";

import {
    yearlyUpdate,
    regrowResources,
    tryBirths,
    updateFactions,
    getGroupCenter,
    createFaction
} from "./simulation-social.js";

import {
    updateCities,
    isRoadPosition
} from "./simulation-cities.js";

import { generateFinalReport } from "./simulation-report.js";

import {
    updateDisasters,
    updateDisasterEffects
} from "./simulation-disasters.js";

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}

function compactDeadResources(resources) {
    let writeIndex = 0;

    for (let readIndex = 0; readIndex < resources.length; readIndex++) {
        const resource = resources[readIndex];

        if (resource.alive === false) {
            continue;
        }

        resources[writeIndex] = resource;
        writeIndex++;
    }

    if (writeIndex < resources.length) {
        resources.length = writeIndex;
    }
}

export class Simulation {
    constructor() {
        this.reset();
    }

    reset(settings = {}) {
        this.settings = {
            initialPopulation: Number(
                settings.initialPopulation ?? CONFIG.world.initialPopulation
            ),
            maximumPopulation: Number(
                settings.maximumPopulation ?? CONFIG.world.maximumPopulation
            ),
            maximumFactions: Number(
                settings.maximumFactions ?? CONFIG.factions.maximumCount
            ),
            difficulty: settings.difficulty ?? "normal",
            reproduction: settings.reproduction ?? "normal",
            resources: settings.resources ?? "normal",
            waterSources: Number(
                settings.waterSources ?? CONFIG.world.initialWaterSources
            ),
            genderRatio: settings.genderRatio ?? "balanced",
            mapSize: settings.mapSize ?? "small",
            woodScarcity: Number(settings.woodScarcity ?? 0),
            stoneScarcity: Number(settings.stoneScarcity ?? 0),
            disasters: settings.disasters ?? "normal"
        };

        this.settings.initialPopulation = Math.max(
            2,
            Math.min(300, this.settings.initialPopulation)
        );

        this.settings.maximumPopulation = Math.max(
            this.settings.initialPopulation,
            Math.min(300, this.settings.maximumPopulation)
        );

        this.settings.maximumFactions = Math.max(
            1,
            Math.min(5, this.settings.maximumFactions)
        );

        this.settings.waterSources = Math.max(
            1,
            Math.min(10, this.settings.waterSources)
        );

        this.settings.woodScarcity = Math.max(
            0,
            Math.min(100, this.settings.woodScarcity)
        );

        this.settings.stoneScarcity = Math.max(
            0,
            Math.min(100, this.settings.stoneScarcity)
        );

        const selectedMap = WORLD_SIZES.find(
            map => map.id === this.settings.mapSize
        ) || WORLD_SIZES[0];

        this.width = selectedMap.width;
        this.height = selectedMap.height;

        this.resourceScale =
            (this.width * this.height) /
            (CONFIG.world.width * CONFIG.world.height);

        this.year = 1;
        this.tick = 0;

        this.population = [];
        this.trees = [];
        this.bushes = [];
        this.stones = [];
        this.waterSources = [];
        this.houses = [];

        this.warehouses = [];
        this.fruitPlants = [];

        this.cities = [];

        this.totalFruitTreesPlanted = 0;
        this.totalFruitHarvested = 0;

        this.factions = [];
        this.events = [];

        this.food = CONFIG.world.initialFood;
        this.wood = CONFIG.world.initialWood;
        this.stone = 0;

        this.totalBirths = 0;
        this.totalDeaths = 0;
        this.maximumPopulation = 0;
        this.initialPopulationCount = 0;

        this.deathCauses = {
            oldAge: 0,
            hunger: 0,
            thirst: 0,
            exhaustion: 0,
            health: 0,
            disaster: 0
        };

        this.totalGroupsCreated = 0;
        this.totalFactionsCreated = 0;
        this.groupsPromotedToFaction = 0;

        this.disasterHistory = [];
        this.disasterEffects = [];

        this.disasterStats = {
            total: 0,
            floods: 0,
            meteors: 0,
            peopleKilled: 0,
            peopleInjured: 0,
            housesDestroyed: 0,
            warehousesDestroyed: 0,
            farmsDestroyed: 0,
            citiesDestroyed: 0,
            resourcesDestroyed: 0
        };

        this.nextId = 1;
        this.nextFactionId = 1;
        this.nextCityId = 1;

        this.running = false;
        this.finished = false;
        this.endMessage = "";

        this.applyDifficulty();
        this.applyReproduction();

        this.generateResources();
        this.generatePopulation();

        this.initialPopulationCount = this.population.length;
        this.maximumPopulation = this.population.length;

        this.addEvent("🌱 Uma nova civilização surgiu neste mundo.");

        this.addEvent(
            `👥 ${this.population.length} habitantes começaram uma nova vida.`
        );

        this.addEvent(
            `💧 Existem ${this.waterSources.length} fontes de água neste mundo.`
        );

        this.addEvent(
            `🗺️ O mundo possui dimensões de ${this.width} × ${this.height}.`
        );

        this.addEvent(
            `🎯 Limite populacional: ${this.settings.maximumPopulation} habitantes.`
        );

        this.addEvent(
            `🏳️ Limite de facções independentes: ${this.settings.maximumFactions}.`
        );

        this.addEvent(
            `🪵 Escassez de madeira: ${this.settings.woodScarcity}%.`
        );

        this.addEvent(
            `🪨 Escassez de pedra: ${this.settings.stoneScarcity}%.`
        );

        const disasterNames = {
            off: "Desativadas",
            normal: "Normais",
            frequent: "Frequentes"
        };

        this.addEvent(
            `🌪️ Catástrofes naturais: ${disasterNames[this.settings.disasters] || "Normais"}.`
        );
    }

    // -----------------------------------------------------
    // ESCASSEZ DE RECURSOS
    // -----------------------------------------------------

    getResourceScarcityMultiplier(type) {
        const scarcity = type === "wood"
            ? this.settings.woodScarcity
            : this.settings.stoneScarcity;

        // Mesmo com escassez máxima, permanece uma pequena
        // quantidade de recursos para evitar um bloqueio total.
        return 1 - (scarcity / 100) * 0.90;
    }

    // -----------------------------------------------------
    // VERIFICAÇÃO DE ESPAÇO LIVRE
    // -----------------------------------------------------

    isPositionAvailable(x, y, radius = 0.35) {
        if (
            x < radius + 0.5 ||
            y < radius + 0.5 ||
            x > this.width - radius - 0.5 ||
            y > this.height - radius - 0.5
        ) {
            return false;
        }

        if (isRoadPosition(this, x, y)) {
            return false;
        }

        for (const source of this.waterSources) {
            const waterRadiusX = source.radius * 1.3 + radius;
            const waterRadiusY = source.radius * 0.9 + radius;

            const dx = (x - source.x) / waterRadiusX;
            const dy = (y - source.y) / waterRadiusY;

            if (dx * dx + dy * dy <= 1) {
                return false;
            }
        }

        const checkObjects = (objects, objectRadius) => {
            for (const object of objects) {
                if (object.alive === false) continue;

                const distance = Math.hypot(
                    x - object.x,
                    y - object.y
                );

                if (distance < radius + objectRadius) {
                    return false;
                }
            }

            return true;
        };

        if (!checkObjects(this.trees, 0.55)) return false;
        if (!checkObjects(this.bushes, 0.28)) return false;
        if (!checkObjects(this.stones, 0.35)) return false;
        if (!checkObjects(this.fruitPlants, 0.55)) return false;
        if (!checkObjects(this.houses, 0.90)) return false;
        if (!checkObjects(this.warehouses, 1.05)) return false;

        return true;
    }

    findAvailablePosition(
        minX = 1,
        maxX = this.width - 1,
        minY = 1,
        maxY = this.height - 1,
        radius = 0.35
    ) {
        const safeMinX = Math.max(radius + 0.5, minX);
        const safeMaxX = Math.min(this.width - radius - 0.5, maxX);

        const safeMinY = Math.max(radius + 0.5, minY);
        const safeMaxY = Math.min(this.height - radius - 0.5, maxY);

        if (safeMinX >= safeMaxX || safeMinY >= safeMaxY) {
            return null;
        }

        for (let attempt = 0; attempt < 100; attempt++) {
            const x = random(safeMinX, safeMaxX);
            const y = random(safeMinY, safeMaxY);

            if (this.isPositionAvailable(x, y, radius)) {
                return { x, y };
            }
        }

        return null;
    }

    // -----------------------------------------------------
    // DIFICULDADE E REPRODUÇÃO
    // -----------------------------------------------------

    applyDifficulty() {
        const settings = {
            easy: {
                hungerRate: 0.025,
                thirstRate: 0.025,
                healthDamage: 0.035
            },
            normal: {
                hungerRate: 0.045,
                thirstRate: 0.045,
                healthDamage: 0.065
            },
            hard: {
                hungerRate: 0.070,
                thirstRate: 0.070,
                healthDamage: 0.10
            }
        };

        this.difficulty = settings[this.settings.difficulty]
            || settings.normal;
    }

    applyReproduction() {
        const settings = {
            low: 0.12,
            normal: 0.35,
            high: 0.65
        };

        this.birthChance = settings[this.settings.reproduction]
            ?? settings.normal;
    }

    getResourceMultiplier() {
        const multipliers = {
            scarce: 0.5,
            normal: 1,
            abundant: 2
        };

        return multipliers[this.settings.resources] ?? 1;
    }

    // -----------------------------------------------------
    // GERAÇÃO DOS RECURSOS
    // -----------------------------------------------------

    generateResources() {
        const multiplier =
            this.getResourceMultiplier() * this.resourceScale;

        const treeCount = Math.round(
            CONFIG.world.initialTrees *
            multiplier *
            this.getResourceScarcityMultiplier("wood")
        );

        const bushCount = Math.round(
            CONFIG.world.initialBushes * multiplier
        );

        const stoneCount = Math.round(
            CONFIG.world.initialStones *
            multiplier *
            this.getResourceScarcityMultiplier("stone")
        );

        // Fontes de água: a quantidade é configurável,
        // mantendo o formato visual existente.
        for (let i = 0; i < this.settings.waterSources; i++) {
            let position = null;
            const radius = random(1.5, 2.5);

            for (let attempt = 0; attempt < 100; attempt++) {
                const x = random(4, this.width - 4);
                const y = random(4, this.height - 4);

                const overlapsWater = this.waterSources.some(source => {
                    const distance = Math.hypot(
                        x - source.x,
                        y - source.y
                    );

                    return distance < radius * 1.3 + source.radius * 1.3;
                });

                if (!overlapsWater) {
                    position = { x, y };
                    break;
                }
            }

            if (!position) continue;

            this.waterSources.push({
                x: position.x,
                y: position.y,
                radius
            });
        }

        // Árvores.
        for (let i = 0; i < treeCount; i++) {
            const position = this.findAvailablePosition(
                1,
                this.width - 1,
                1,
                this.height - 1,
                0.55
            );

            if (!position) break;

            this.trees.push({
                x: position.x,
                y: position.y,
                amount: Math.floor(random(2, 5)),
                alive: true
            });
        }

        // Arbustos.
        for (let i = 0; i < bushCount; i++) {
            const position = this.findAvailablePosition(
                1,
                this.width - 1,
                1,
                this.height - 1,
                0.30
            );

            if (!position) break;

            this.bushes.push({
                x: position.x,
                y: position.y,
                amount: Math.floor(random(1, 4)),
                alive: true
            });
        }

        // Pedras.
        for (let i = 0; i < stoneCount; i++) {
            const position = this.findAvailablePosition(
                1,
                this.width - 1,
                1,
                this.height - 1,
                0.35
            );

            if (!position) break;

            this.stones.push({
                x: position.x,
                y: position.y,
                amount: Math.floor(random(2, 6)),
                alive: true
            });
        }

        this.food = Math.round(
            CONFIG.world.initialFood * this.getResourceMultiplier()
        );

        this.wood = Math.round(
            CONFIG.world.initialWood *
            this.getResourceMultiplier() *
            this.getResourceScarcityMultiplier("wood")
        );
    }

    // -----------------------------------------------------
    // GERAÇÃO DA POPULAÇÃO
    // -----------------------------------------------------

    generatePopulation() {
        const count = this.settings.initialPopulation;

        let femaleRatio = 0.5;

        if (this.settings.genderRatio === "moreWomen") {
            femaleRatio = 0.7;
        } else if (this.settings.genderRatio === "moreMen") {
            femaleRatio = 0.3;
        }

        const femaleCount = Math.round(count * femaleRatio);

        for (let i = 0; i < count; i++) {
            const gender = i < femaleCount ? "female" : "male";

            const position = this.findAvailablePosition(
                2,
                this.width - 2,
                2,
                this.height - 2,
                0.20
            );

            const x = position
                ? position.x
                : random(2, this.width - 2);

            const y = position
                ? position.y
                : random(2, this.height - 2);

            this.population.push(
                this.createPerson(x, y, null, gender)
            );
        }

        this.population = shuffle(this.population);
    }

    createPerson(x, y, parent = null, gender = null) {
        const name = NAMES[Math.floor(Math.random() * NAMES.length)];

        const personGender = gender
            || (Math.random() < 0.5 ? "female" : "male");

        return {
            id: this.nextId++,
            name: `${name} ${this.nextId - 1}`,
            gender: personGender,

            x,
            y,
            prevX: x,
            prevY: y,
            targetX: x,
            targetY: y,

            hunger: random(0, 10),
            thirst: random(0, 10),
            energy: random(70, 100),
            health: 100,

            age: parent ? 0 : random(18, 35),

            personality: PERSONALITIES[
                Math.floor(Math.random() * PERSONALITIES.length)
            ],

            profession: null,

            inventory: {
                food: 0,
                wood: 0,
                stone: 0
            },

            action: "Explorando",
            actionTimer: 0,
            reproductionCooldown: 0,
            alive: true,
            parentId: parent ? parent.id : null,

            factionId: null
        };
    }

    // -----------------------------------------------------
    // EVENTOS
    // -----------------------------------------------------

    addEvent(message) {
        this.events.unshift({
            year: this.year,
            message,
            time: Date.now()
        });

        if (this.events.length > 100) {
            this.events.pop();
        }
    }

    // -----------------------------------------------------
    // ATUALIZAÇÃO DA SIMULAÇÃO
    // -----------------------------------------------------

    update() {
        if (!this.running || this.finished) return;

        this.tick++;

        updateDisasterEffects(this);

        if (this.tick % CONFIG.simulation.yearLength === 0) {
            this.year++;

            // Usa o método da classe para executar também
            // o amadurecimento das árvores frutíferas.
            this.yearlyUpdate();

            updateDisasters(this);
        }

        for (const person of this.population) {
            if (!person.alive) continue;

            person.prevX = person.x;
            person.prevY = person.y;

            this.updateNeeds(person);

            if (!person.alive) continue;

            this.makeDecision(person);
            this.movePerson(person);
        }

        this.removeDead();

        this.updateCities();

        this.checkPopulation();
    }

    updateNeeds(person) {
        updateNeeds(this, person);
    }

    makeDecision(person) {
        makeDecision(this, person);
    }

    findWater(person) {
        findWater(this, person);
    }

    eat(person) {
        eat(this, person);
    }

    findResource(person, resources, type, action) {
        findResource(this, person, resources, type, action);
    }

    movePerson(person) {
        movePerson(this, person);
    }

    depositResources(person) {
        depositResources(this, person);
    }

    // -----------------------------------------------------
    // CIDADES E CONSTRUÇÕES
    // -----------------------------------------------------

    updateCities() {
        updateCities(this);
    }

    tryBuildHouse() {
        this.updateCities();
    }

    tryBuildWarehouse() {
        this.updateCities();
    }

    // -----------------------------------------------------
    // PLANTAÇÕES
    // -----------------------------------------------------

    yearlyUpdate() {
        yearlyUpdate(this);
        this.updateFruitPlants();
    }

    updateFruitPlants() {
        for (const plant of this.fruitPlants) {
            if (!plant.alive || plant.fruit > 0) continue;

            plant.growth += 1;

            if (plant.growth >= 3) {
                plant.fruit = 8;
                plant.growth = 3;
            }
        }
    }

    getFoodCapacity() {
        const startingCapacity = Math.max(
            60,
            CONFIG.world.initialFood * this.getResourceMultiplier()
        );

        return startingCapacity + this.warehouses.reduce(
            (sum, warehouse) => sum + warehouse.capacity,
            0
        );
    }

    // -----------------------------------------------------
    // GRUPOS, FACÇÕES E RECURSOS
    // -----------------------------------------------------

    regrowResources() {
        regrowResources(this);
    }

    tryBirths() {
        tryBirths(this);
    }

    updateFactions() {
        updateFactions(this);
    }

    getGroupCenter(members) {
        return getGroupCenter(members);
    }

    createFaction(members) {
        createFaction(this, members);
    }

    // -----------------------------------------------------
    // ENCERRAMENTO
    // -----------------------------------------------------

    removeDead() {
        this.population = this.population.filter(person => person.alive);

        if (this.tick % CONFIG.simulation.yearLength !== 0) {
            return;
        }

        compactDeadResources(this.trees);
        compactDeadResources(this.bushes);
        compactDeadResources(this.stones);
        compactDeadResources(this.fruitPlants);
    }

    checkPopulation() {
        const living = this.population.length;

        this.maximumPopulation = Math.max(
            this.maximumPopulation,
            living
        );

        if (living === 0) {
            this.finish(
                "Todos os habitantes morreram. A civilização chegou ao fim."
            );
        }

        if (this.year >= 500) {
            this.finish("A simulação atingiu o limite de 500 anos.");
        }
    }

    finish(message) {
        this.running = false;
        this.finished = true;
        this.endMessage = message;
    }

    // -----------------------------------------------------
    // ESTATÍSTICAS
    // -----------------------------------------------------

    getStats() {
        let females = 0;
        let males = 0;

        for (const person of this.population) {
            if (person.gender === "female") females++;
            else males++;
        }

        let groups = 0;
        let factions = 0;

        for (const faction of this.factions) {
            if (faction.type === "Facção") factions++;
            else groups++;
        }

        return {
            population: this.population.length,
            year: this.year,
            food: Math.floor(this.food),
            wood: Math.floor(this.wood),
            stone: Math.floor(this.stone),
            houses: this.houses.length,
            births: this.totalBirths,
            deaths: this.totalDeaths,
            maximumPopulation: this.maximumPopulation,
            warehouses: this.warehouses.length,
            fruitPlants: this.fruitPlants.length,
            farmers: this.population.filter(person =>
                person.profession === "Agricultor"
            ).length,
            females,
            males,
            groups,
            factions
        };
    }

    getFinalReport() {
        return generateFinalReport(this);
    }
}
