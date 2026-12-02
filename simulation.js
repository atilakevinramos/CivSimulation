
import { CONFIG, PERSONALITIES, NAMES } from "./data.js";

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
            initialPopulation: Number(settings.initialPopulation ?? CONFIG.world.initialPopulation),
            maximumPopulation: Number(settings.maximumPopulation ?? CONFIG.world.maximumPopulation),
            difficulty: settings.difficulty ?? "normal",
            reproduction: settings.reproduction ?? "normal",
            resources: settings.resources ?? "normal",
            waterSources: Number(settings.waterSources ?? CONFIG.world.initialWaterSources),
            genderRatio: settings.genderRatio ?? "balanced"
        };

        this.settings.initialPopulation = Math.max(
            2,
            Math.min(100, this.settings.initialPopulation)
        );

        this.settings.maximumPopulation = Math.max(
            this.settings.initialPopulation,
            Math.min(100, this.settings.maximumPopulation)
        );

        this.width = CONFIG.world.width;
        this.height = CONFIG.world.height;

        this.year = 1;
        this.tick = 0;

        this.population = [];
        this.trees = [];
        this.bushes = [];
        this.stones = [];
        this.waterSources = [];
        this.houses = [];
        this.events = [];

        this.food = CONFIG.world.initialFood;
        this.wood = CONFIG.world.initialWood;
        this.stone = 0;

        this.totalBirths = 0;
        this.totalDeaths = 0;
        this.maximumPopulation = 0;
        this.nextId = 1;

        this.running = false;
        this.finished = false;
        this.endMessage = "";

        this.applyDifficulty();
        this.applyReproduction();

        this.generateResources();
        this.generatePopulation();

        this.maximumPopulation = this.population.length;

        this.addEvent("🌱 Uma nova civilização surgiu neste mundo.");
        this.addEvent(`👥 ${this.population.length} habitantes começaram uma nova vida.`);
        this.addEvent(`💧 Existem ${this.waterSources.length} fontes de água neste mundo.`);
        this.addEvent(`🎯 Limite populacional: ${this.settings.maximumPopulation} habitantes.`);
    }

    applyDifficulty() {
        const difficultySettings = {
            easy: {
                hungerRate: 0.25,
                thirstRate: 0.25,
                healthDamage: 0.35
            },
            normal: {
                hungerRate: 0.45,
                thirstRate: 0.45,
                healthDamage: 0.65
            },
            hard: {
                hungerRate: 0.70,
                thirstRate: 0.70,
                healthDamage: 1.0
            }
        };

        this.difficulty = difficultySettings[this.settings.difficulty]
            || difficultySettings.normal;
    }

    applyReproduction() {
        const reproductionSettings = {
            low: 0.12,
            normal: 0.35,
            high: 0.65
        };

        this.birthChance = reproductionSettings[this.settings.reproduction]
            ?? reproductionSettings.normal;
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
        const multiplier = this.getResourceMultiplier();

        const treeCount = Math.round(CONFIG.world.initialTrees * multiplier);
        const bushCount = Math.round(CONFIG.world.initialBushes * multiplier);
        const stoneCount = Math.round(CONFIG.world.initialStones * multiplier);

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

        this.food = Math.round(CONFIG.world.initialFood * multiplier);
        this.wood = Math.round(CONFIG.world.initialWood * multiplier);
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

            const person = this.createPerson(
                random(5, this.width - 5),
                random(5, this.height - 5),
                null,
                gender
            );

            this.population.push(person);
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

            inventory: {
                food: 0,
                wood: 0,
                stone: 0
            },

            action: "Explorando",
            actionTimer: 0,
            reproductionCooldown: 0,
            alive: true,
            parentId: parent ? parent.id : null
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

            this.updateNeeds(person);

            if (!person.alive) continue;

            this.makeDecision(person);
            this.movePerson(person);
        }

        this.removeDead();
        this.tryBuildHouse();
        this.checkPopulation();
    }

    updateNeeds(person) {
        person.hunger = Math.min(
            100,
            person.hunger + this.difficulty.hungerRate
        );

        person.thirst = Math.min(
            100,
            person.thirst + this.difficulty.thirstRate
        );

        person.energy = Math.max(
            0,
            person.energy - CONFIG.inhabitants.energyLoss
        );

        if (person.hunger >= 90) {
            person.health -= this.difficulty.healthDamage;
        }

        if (person.thirst >= 90) {
            person.health -= this.difficulty.healthDamage * 1.2;
        }

        if (person.energy <= 0) {
            person.health -= 0.3;
        }

        if (person.health <= 0) {
            person.alive = false;
            this.totalDeaths++;

            let cause = "problemas de saúde";

            if (person.thirst >= 90) {
                cause = "desidratação";
            } else if (person.hunger >= 90) {
                cause = "fome";
            } else if (person.energy <= 0) {
                cause = "exaustão";
            }

            this.addEvent(`💀 ${person.name} faleceu por ${cause}.`);
        }
    }

    makeDecision(person) {
        // Necessidades urgentes têm prioridade, mesmo durante uma ação.
        if (person.thirst >= 35) {
            this.findWater(person);
            return;
        }

        if (person.hunger >= 35) {
            if (person.inventory.food > 0) {
                this.eat(person);
                return;
            }

            if (this.food > 0) {
                const amount = Math.min(2, this.food);

                this.food -= amount;
                person.inventory.food += amount;

                this.eat(person);
                return;
            }

            this.findResource(
                person,
                this.bushes,
                "food",
                "Procurando alimentos"
            );

            return;
        }

        if (person.actionTimer > 0) {
            person.actionTimer--;
            return;
        }

        if (person.energy <= 25) {
            person.action = "Descansando";
            person.actionTimer = 2;

            person.energy = Math.min(
                100,
                person.energy + CONFIG.inhabitants.energyRecovery * 2
            );

            return;
        }

        if (
            person.inventory.wood >= 3 ||
            person.inventory.stone >= 3 ||
            person.inventory.food >= 3
        ) {
            this.depositResources(person);
            return;
        }

        if (this.food < 40) {
            this.findResource(
                person,
                this.bushes,
                "food",
                "Coletando alimentos"
            );
            return;
        }

        if (this.wood < 50) {
            this.findResource(
                person,
                this.trees,
                "wood",
                "Coletando madeira"
            );
            return;
        }

        if (this.stone < 30) {
            this.findResource(
                person,
                this.stones,
                "stone",
                "Coletando pedras"
            );
            return;
        }

        const choice = Math.random();

        if (choice < 0.30) {
            this.findResource(person, this.trees, "wood", "Coletando madeira");
        } else if (choice < 0.55) {
            this.findResource(person, this.stones, "stone", "Coletando pedras");
        } else if (choice < 0.80) {
            this.findResource(person, this.bushes, "food", "Coletando alimentos");
        } else {
            person.action = "Explorando";
            person.targetX = random(1, this.width - 1);
            person.targetY = random(1, this.height - 1);
            person.actionTimer = 2;
        }
    }

    findWater(person) {
        let nearestSource = null;
        let nearestDistanceSquared = Infinity;

        for (const source of this.waterSources) {
            const dx = person.x - source.x;
            const dy = person.y - source.y;
            const distanceSquared = dx * dx + dy * dy;

            if (distanceSquared < nearestDistanceSquared) {
                nearestDistanceSquared = distanceSquared;
                nearestSource = source;
            }
        }

        if (!nearestSource) {
            person.action = "Procurando água";
            person.targetX = random(1, this.width - 1);
            person.targetY = random(1, this.height - 1);
            return;
        }

        person.targetX = nearestSource.x;
        person.targetY = nearestSource.y;
        person.action = "Indo beber água";

        if (nearestDistanceSquared < 1.0) {
            person.thirst = Math.max(
                0,
                person.thirst - CONFIG.inhabitants.waterValue
            );

            person.health = Math.min(100, person.health + 1);
            person.action = "Bebendo água";
            person.actionTimer = 2;

            this.addEvent(`💧 ${person.name} bebeu água.`);
        }
    }

    eat(person) {
        if (person.inventory.food <= 0) return;

        person.inventory.food--;

        person.hunger = Math.max(
            0,
            person.hunger - CONFIG.inhabitants.foodValue
        );

        person.health = Math.min(100, person.health + 2);
        person.action = "Comendo";
        person.actionTimer = 1;
    }

    findResource(person, resources, type, action) {
        let nearestResource = null;
        let nearestDistanceSquared = Infinity;

        for (const resource of resources) {
            if (!resource.alive || resource.amount <= 0) continue;

            const dx = person.x - resource.x;
            const dy = person.y - resource.y;
            const distanceSquared = dx * dx + dy * dy;

            if (distanceSquared < nearestDistanceSquared) {
                nearestDistanceSquared = distanceSquared;
                nearestResource = resource;
            }
        }

        if (!nearestResource) {
            person.action = "Explorando";
            person.targetX = random(1, this.width - 1);
            person.targetY = random(1, this.height - 1);
            return;
        }

        person.targetX = nearestResource.x;
        person.targetY = nearestResource.y;
        person.action = action;

        if (nearestDistanceSquared < 0.64) {
            if (type === "food") {
                const amount = Math.min(
                    CONFIG.inhabitants.foodPerBush,
                    nearestResource.amount
                );

                nearestResource.amount -= amount;
                person.inventory.food += amount;

                this.addEvent(`🫐 ${person.name} encontrou alimentos.`);
            }

            if (type === "wood") {
                const amount = Math.min(
                    CONFIG.inhabitants.woodPerTree,
                    nearestResource.amount
                );

                nearestResource.amount -= amount;
                person.inventory.wood += amount;

                this.addEvent(`🪵 ${person.name} coletou madeira.`);
            }

            if (type === "stone") {
                const amount = Math.min(
                    CONFIG.inhabitants.stonePerRock,
                    nearestResource.amount
                );

                nearestResource.amount -= amount;
                person.inventory.stone += amount;

                this.addEvent(`🪨 ${person.name} coletou pedras.`);
            }

            if (nearestResource.amount <= 0) {
                nearestResource.alive = false;
            }

            person.actionTimer = 1;
        }
    }

    movePerson(person) {
        const dx = person.targetX - person.x;
        const dy = person.targetY - person.y;

        const distanceToTarget = Math.hypot(dx, dy);

        if (distanceToTarget < 0.08) return;

        const personalityBonus = person.personality === "Explorador"
            ? 1.15
            : 1;

        const speed = CONFIG.inhabitants.movementSpeed * personalityBonus;

        person.x += (dx / distanceToTarget) * speed;
        person.y += (dy / distanceToTarget) * speed;

        person.x = Math.max(0.5, Math.min(this.width - 0.5, person.x));
        person.y = Math.max(0.5, Math.min(this.height - 0.5, person.y));
    }

    depositResources(person) {
        this.wood += person.inventory.wood;
        this.food += person.inventory.food;
        this.stone += person.inventory.stone;

        person.inventory.wood = 0;
        person.inventory.food = 0;
        person.inventory.stone = 0;

        person.action = "Armazenando recursos";
        person.actionTimer = 1;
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
        for (const person of this.population) {
            if (!person.alive) continue;

            person.age += 1;

            if (person.reproductionCooldown > 0) {
                person.reproductionCooldown--;
            }

            if (person.age >= CONFIG.simulation.maximumAge) {
                person.alive = false;
                this.totalDeaths++;

                this.addEvent(
                    `🕯️ ${person.name} faleceu aos ${Math.floor(person.age)} anos.`
                );
            }
        }

        this.regrowResources();
        this.tryBirths();

        if (this.year % 5 === 0) {
            this.addEvent(`📅 A civilização chegou ao ano ${this.year}.`);
        }
    }

    regrowResources() {
        const treeCount = this.trees.filter(tree => tree.alive).length;
        const bushCount = this.bushes.filter(bush => bush.alive).length;
        const stoneCount = this.stones.filter(stone => stone.alive).length;

        const multiplier = this.getResourceMultiplier();

        if (treeCount < CONFIG.world.initialTrees * multiplier * 0.75) {
            for (let i = 0; i < 3; i++) {
                this.trees.push({
                    x: random(1, this.width - 1),
                    y: random(1, this.height - 1),
                    amount: 3,
                    alive: true
                });
            }
        }

        if (bushCount < CONFIG.world.initialBushes * multiplier * 0.75) {
            for (let i = 0; i < 4; i++) {
                this.bushes.push({
                    x: random(1, this.width - 1),
                    y: random(1, this.height - 1),
                    amount: 3,
                    alive: true
                });
            }
        }

        if (stoneCount < CONFIG.world.initialStones * multiplier * 0.75) {
            for (let i = 0; i < 2; i++) {
                this.stones.push({
                    x: random(1, this.width - 1),
                    y: random(1, this.height - 1),
                    amount: 3,
                    alive: true
                });
            }
        }
    }

    tryBirths() {
        if (this.population.length >= this.settings.maximumPopulation) {
            return;
        }

        if (this.food < 10) return;

        const eligibleFemales = shuffle(this.population.filter(person =>
            person.alive &&
            person.gender === "female" &&
            person.age >= 18 &&
            person.age <= 45 &&
            person.reproductionCooldown === 0
        ));

        const eligibleMales = shuffle(this.population.filter(person =>
            person.alive &&
            person.gender === "male" &&
            person.age >= 18 &&
            person.age <= 55 &&
            person.reproductionCooldown === 0
        ));

        const numberOfPairs = Math.min(
            eligibleFemales.length,
            eligibleMales.length
        );

        for (let i = 0; i < numberOfPairs; i++) {
            if (this.population.length >= this.settings.maximumPopulation) {
                break;
            }

            const mother = eligibleFemales[i];
            const father = eligibleMales[i];

            if (Math.random() > this.birthChance) continue;

            const child = this.createPerson(
                mother.x + random(-0.5, 0.5),
                mother.y + random(-0.5, 0.5),
                mother
            );

            this.population.push(child);

            mother.reproductionCooldown = 3;
            father.reproductionCooldown = 3;

            this.totalBirths++;

            this.addEvent(
                `👶 ${child.name} nasceu! Pais: ${mother.name} e ${father.name}.`
            );
        }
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
        const females = this.population.filter(person =>
            person.gender === "female"
        ).length;

        const males = this.population.filter(person =>
            person.gender === "male"
        ).length;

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
            females,
            males
        };
    }
}
