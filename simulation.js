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
            difficulty: settings.difficulty ?? "normal",
            reproduction: settings.reproduction ?? "normal",
            resources: settings.resources ?? "normal",
            waterSources: Number(
                settings.waterSources ?? CONFIG.world.initialWaterSources
            ),
            genderRatio: settings.genderRatio ?? "balanced",
            mapSize: settings.mapSize ?? "small"
        };

        this.settings.initialPopulation = Math.max(
            2,
            Math.min(100, this.settings.initialPopulation)
        );

        this.settings.maximumPopulation = Math.max(
            this.settings.initialPopulation,
            Math.min(100, this.settings.maximumPopulation)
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

        // Novas construções e plantações.
        this.warehouses = [];
        this.fruitPlants = [];

        // Estatísticas da agricultura.
        this.totalFruitTreesPlanted = 0;
        this.totalFruitHarvested = 0;

        this.factions = [];
        this.events = [];

        this.food = CONFIG.world.initialFood;
        this.wood = CONFIG.world.initialWood;
        this.stone = 0;

        // Estatísticas acumuladas para o relatório final.
        this.totalBirths = 0;
        this.totalDeaths = 0;
        this.maximumPopulation = 0;
        this.initialPopulationCount = 0;

        this.deathCauses = {
            oldAge: 0,
            hunger: 0,
            thirst: 0,
            exhaustion: 0,
            health: 0
        };

        this.totalGroupsCreated = 0;
        this.totalFactionsCreated = 0;
        this.groupsPromotedToFaction = 0;

        this.nextId = 1;
        this.nextFactionId = 1;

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
    }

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

    generateResources() {
        const multiplier =
            this.getResourceMultiplier() * this.resourceScale;

        const treeCount = Math.round(
            CONFIG.world.initialTrees * multiplier
        );

        const bushCount = Math.round(
            CONFIG.world.initialBushes * multiplier
        );

        const stoneCount = Math.round(
            CONFIG.world.initialStones * multiplier
        );

        for (let i = 0; i < treeCount; i++) {
            this.trees.push({
                x: random(1, this.width - 1),
                y: random(1, this.height - 1),
                amount: Math.floor(random(2, 5)),
                alive: true
            });
        }

        for (let i = 0; i < bushCount; i++) {
            this.bushes.push({
                x: random(1, this.width - 1),
                y: random(1, this.height - 1),
                amount: Math.floor(random(1, 4)),
                alive: true
            });
        }

        for (let i = 0; i < stoneCount; i++) {
            this.stones.push({
                x: random(1, this.width - 1),
                y: random(1, this.height - 1),
                amount: Math.floor(random(2, 6)),
                alive: true
            });
        }

        for (let i = 0; i < this.settings.waterSources; i++) {
            this.waterSources.push({
                x: random(4, this.width - 4),
                y: random(4, this.height - 4),
                radius: random(1.5, 2.5)
            });
        }

        this.food = Math.round(
            CONFIG.world.initialFood * this.getResourceMultiplier()
        );

        this.wood = Math.round(
            CONFIG.world.initialWood * this.getResourceMultiplier()
        );
    }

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

            this.population.push(
                this.createPerson(
                    random(5, this.width - 5),
                    random(5, this.height - 5),
                    null,
                    gender
                )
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

    update() {
        if (!this.running || this.finished) return;

        this.tick++;

        if (this.tick % CONFIG.simulation.yearLength === 0) {
            this.year++;
            this.yearlyUpdate();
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
        this.tryBuildHouse();
        this.tryBuildWarehouse();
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

    tryBuildHouse() {
        const living = this.population.length;

        const capacity =
            8 + this.houses.length * CONFIG.inhabitants.housePopulation;

        if (
            living > capacity &&
            this.wood >= CONFIG.inhabitants.houseCost
        ) {
            this.wood -= CONFIG.inhabitants.houseCost;

            this.houses.push({
                x: random(8, this.width - 8),
                y: random(8, this.height - 8)
            });

            this.addEvent("🏠 A comunidade construiu uma nova casa!");
        }
    }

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

    tryBuildWarehouse() {
        const population = this.population.length;

        if (population < 8) return;

        const desiredWarehouses = Math.max(
            1,
            Math.floor(population / 25)
        );

        if (this.warehouses.length >= desiredWarehouses) return;
        if (this.wood < 30 || this.stone < 10) return;

        this.wood -= 30;
        this.stone -= 10;

        const centerX = this.population.reduce(
            (sum, person) => sum + person.x,
            0
        ) / population;

        const centerY = this.population.reduce(
            (sum, person) => sum + person.y,
            0
        ) / population;

        this.warehouses.push({
            x: Math.max(2, Math.min(this.width - 2, centerX + random(-3, 3))),
            y: Math.max(2, Math.min(this.height - 2, centerY + random(-3, 3))),
            capacity: 150,
            createdYear: this.year
        });

        this.addEvent(
            "🏚️ A comunidade construiu um armazém! Capacidade de armazenamento aumentada."
        );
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

    removeDead() {
        this.population = this.population.filter(person => person.alive);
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
        const map = WORLD_SIZES.find(
            item => item.id === this.settings.mapSize
        ) || WORLD_SIZES[0];

        const difficultyNames = {
            easy: "Fácil",
            normal: "Normal",
            hard: "Difícil"
        };

        const reproductionNames = {
            low: "Baixa",
            normal: "Normal",
            high: "Alta"
        };

        const resourceNames = {
            scarce: "Escassos",
            normal: "Normais",
            abundant: "Abundantes"
        };

        const genderNames = {
            balanced: "Equilibrada",
            moreWomen: "Mais mulheres",
            moreMen: "Mais homens"
        };

        const livingIds = new Set(
            this.population.map(person => person.id)
        );

        const activeOrganizations = this.factions
            .map(faction => ({
                ...faction,
                members: faction.members.filter(id => livingIds.has(id))
            }))
            .filter(faction => faction.members.length > 0);

        const activeGroups = activeOrganizations.filter(
            faction => faction.type === "Grupo"
        );

        const activeFactions = activeOrganizations.filter(
            faction => faction.type === "Facção"
        );

        const organizationLines = activeOrganizations.length > 0
            ? activeOrganizations.map(faction =>
                `- ${faction.name} | ${faction.type} | ${faction.members.length} integrante(s) | Criada no ano ${faction.createdYear}`
            )
            : ["Nenhum grupo ou facção permaneceu ativo no final."];

        const populationChange =
            this.population.length - this.initialPopulationCount;

        return [
            "========== RELATÓRIO FINAL DA CIVILIZAÇÃO ==========",
            "",
            "RESULTADO",
            `Ano em que terminou: ${this.year}`,
            `Motivo do encerramento: ${this.endMessage || "Não informado"}`,
            "",
            "CONFIGURAÇÕES INICIAIS",
            `Tamanho do mapa: ${map.label} (${this.width} x ${this.height})`,
            `População inicial: ${this.initialPopulationCount}`,
            `Limite populacional: ${this.settings.maximumPopulation}`,
            `Proporção de gênero: ${genderNames[this.settings.genderRatio] || this.settings.genderRatio}`,
            `Dificuldade: ${difficultyNames[this.settings.difficulty] || this.settings.difficulty}`,
            `Reprodução: ${reproductionNames[this.settings.reproduction] || this.settings.reproduction}`,
            `Recursos: ${resourceNames[this.settings.resources] || this.settings.resources}`,
            `Fontes de água: ${this.settings.waterSources}`,
            "",
            "POPULAÇÃO",
            `População final: ${this.population.length}`,
            `População máxima alcançada: ${this.maximumPopulation}`,
            `Variação em relação ao início: ${populationChange >= 0 ? "+" : ""}${populationChange}`,
            `Nascimentos: ${this.totalBirths}`,
            `Mortes: ${this.totalDeaths}`,
            "",
            "CAUSAS DAS MORTES",
            `Velhice: ${this.deathCauses.oldAge}`,
            `Fome: ${this.deathCauses.hunger}`,
            `Sede/desidratação: ${this.deathCauses.thirst}`,
            `Exaustão: ${this.deathCauses.exhaustion}`,
            `Outros problemas de saúde: ${this.deathCauses.health}`,
            "",
            "GRUPOS E FACÇÕES",
            `Grupos criados: ${this.totalGroupsCreated}`,
            `Facções criadas diretamente: ${this.totalFactionsCreated}`,
            `Grupos que se tornaram facções: ${this.groupsPromotedToFaction}`,
            `Grupos ativos no final: ${activeGroups.length}`,
            `Facções ativas no final: ${activeFactions.length}`,
            ...organizationLines,
            "",
            "RECURSOS E CONSTRUÇÕES NO FINAL",
            `Comida armazenada: ${Math.floor(this.food)}`,
            `Capacidade de armazenamento: ${this.getFoodCapacity()}`,
            `Armazéns construídos: ${this.warehouses.length}`,
            `Árvores frutíferas plantadas: ${this.totalFruitTreesPlanted}`,
            `Árvores frutíferas existentes: ${this.fruitPlants.filter(item => item.alive).length}`,
            `Colheitas realizadas: ${this.totalFruitHarvested}`,
            `Agricultores no final: ${this.population.filter(person => person.profession === "Agricultor").length}`,
            `Madeira armazenada: ${Math.floor(this.wood)}`,
            `Pedra armazenada: ${Math.floor(this.stone)}`,
            `Casas construídas: ${this.houses.length}`,
            `Árvores existentes: ${this.trees.filter(item => item.alive).length}`,
            `Arbustos existentes: ${this.bushes.filter(item => item.alive).length}`,
            `Rochas existentes: ${this.stones.filter(item => item.alive).length}`,
            "",
            "===================================================="
        ].join("\n");
    }
}