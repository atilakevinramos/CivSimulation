
import { CONFIG, PERSONALITIES, NAMES } from "./data.js";

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

export class Simulation {
    constructor() {
        this.reset();
    }

    reset() {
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

        this.generateResources();
        this.generatePopulation();

        this.maximumPopulation = this.population.length;

        this.addEvent("🌱 Uma nova civilização surgiu neste mundo.");
        this.addEvent(`👥 ${this.population.length} habitantes começaram uma nova vida.`);
        this.addEvent(`💧 Existem ${this.waterSources.length} fontes de água neste mundo.`);
    }

    generateResources() {
        for (let i = 0; i < CONFIG.world.initialTrees; i++) {
            this.trees.push({
                x: random(1, this.width - 1),
                y: random(1, this.height - 1),
                amount: Math.floor(random(2, 5)),
                alive: true
            });
        }

        for (let i = 0; i < CONFIG.world.initialBushes; i++) {
            this.bushes.push({
                x: random(1, this.width - 1),
                y: random(1, this.height - 1),
                amount: Math.floor(random(1, 4)),
                alive: true
            });
        }

        for (let i = 0; i < CONFIG.world.initialStones; i++) {
            this.stones.push({
                x: random(1, this.width - 1),
                y: random(1, this.height - 1),
                amount: Math.floor(random(2, 6)),
                alive: true
            });
        }

        for (let i = 0; i < CONFIG.world.initialWaterSources; i++) {
            this.waterSources.push({
                x: random(4, this.width - 4),
                y: random(4, this.height - 4),
                radius: random(1.2, 2.2)
            });
        }
    }

    generatePopulation() {
        for (let i = 0; i < CONFIG.world.initialPopulation; i++) {
            const person = this.createPerson(
                random(5, this.width - 5),
                random(5, this.height - 5)
            );

            this.population.push(person);
        }
    }

    createPerson(x, y, parent = null) {
        const name = NAMES[Math.floor(Math.random() * NAMES.length)];

        return {
            id: this.nextId++,
            name: `${name} ${this.nextId}`,
            x,
            y,
            targetX: x,
            targetY: y,
            hunger: random(0, 15),
            thirst: random(0, 25),
            energy: random(65, 100),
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
            person.hunger + CONFIG.inhabitants.hungerRate
        );

        person.thirst = Math.min(
            100,
            person.thirst + CONFIG.inhabitants.thirstRate
        );

        person.energy = Math.max(
            0,
            person.energy - CONFIG.inhabitants.energyLoss
        );

        if (person.hunger >= 95) {
            person.health -= 1.8;
        }

        if (person.thirst >= 95) {
            person.health -= 2.5;
        }

        if (person.energy <= 0) {
            person.health -= 0.8;
        }

        if (person.health <= 0) {
            person.alive = false;
            this.totalDeaths++;

            let cause = "problemas de saúde";

            if (person.thirst >= 95) {
                cause = "desidratação";
            } else if (person.hunger >= 95) {
                cause = "fome";
            } else if (person.energy <= 0) {
                cause = "exaustão";
            }

            this.addEvent(`💀 ${person.name} faleceu por ${cause}.`);
        }
    }

    makeDecision(person) {
        if (person.actionTimer > 0) {
            person.actionTimer--;
            return;
        }

        // 1. A sede é uma prioridade quando está alta.
        if (person.thirst >= 55) {
            this.findWater(person);
            return;
        }

        // 2. Procurar comida quando estiver com fome.
        if (person.hunger >= 55) {
            if (person.inventory.food > 0) {
                this.eat(person);
                return;
            }

            if (this.food > 0) {
                const amount = Math.min(3, this.food);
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

        // 3. Descansar quando estiver cansado.
        if (person.energy <= 25) {
            person.action = "Descansando";
            person.actionTimer = 3;

            person.energy = Math.min(
                100,
                person.energy + CONFIG.inhabitants.energyRecovery * 3
            );

            return;
        }

        // 4. Guardar recursos coletados.
        if (
            person.inventory.wood >= 3 ||
            person.inventory.stone >= 3 ||
            person.inventory.food >= 3
        ) {
            this.depositResources(person);
            return;
        }

        // 5. Buscar madeira para a comunidade.
        if (
            this.wood < 45 &&
            person.personality !== "Explorador"
        ) {
            this.findResource(
                person,
                this.trees,
                "wood",
                "Coletando madeira"
            );

            return;
        }

        // 6. Buscar pedras para formar um estoque.
        if (this.stone < 30) {
            this.findResource(
                person,
                this.stones,
                "stone",
                "Coletando pedras"
            );

            return;
        }

        // 7. Repor alimentos quando o estoque estiver baixo.
        if (this.food < 35) {
            this.findResource(
                person,
                this.bushes,
                "food",
                "Coletando alimentos"
            );

            return;
        }

        // 8. Explorar ou realizar uma atividade.
        const choice = Math.random();

        if (choice < 0.30) {
            this.findResource(
                person,
                this.trees,
                "wood",
                "Coletando madeira"
            );
        } else if (choice < 0.55) {
            this.findResource(
                person,
                this.stones,
                "stone",
                "Coletando pedras"
            );
        } else if (choice < 0.75) {
            this.findResource(
                person,
                this.bushes,
                "food",
                "Coletando alimentos"
            );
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
            person.actionTimer = 2;
            return;
        }

        person.targetX = nearestSource.x;
        person.targetY = nearestSource.y;
        person.action = "Indo beber água";

        if (nearestDistanceSquared < 0.64) {
            person.thirst = Math.max(
                0,
                person.thirst - CONFIG.inhabitants.waterValue
            );

            person.health = Math.min(100, person.health + 1);
            person.action = "Bebendo água";
            person.actionTimer = 3;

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
            if (!resource.alive || resource.amount <= 0) {
                continue;
            }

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
            person.actionTimer = 2;
            return;
        }

        person.targetX = nearestResource.x;
        person.targetY = nearestResource.y;
        person.action = action;
        person.actionTimer = 0;

        if (nearestDistanceSquared < 0.64) {
            if (type === "food") {
                const amount = Math.min(
                    CONFIG.inhabitants.foodPerBush,
                    nearestResource.amount
                );

                nearestResource.amount -= amount;
                person.inventory.food += amount;

                if (nearestResource.amount <= 0) {
                    nearestResource.alive = false;
                }

                this.addEvent(`🫐 ${person.name} encontrou alimentos.`);
            }

            if (type === "wood") {
                const amount = Math.min(
                    CONFIG.inhabitants.woodPerTree,
                    nearestResource.amount
                );

                nearestResource.amount -= amount;
                person.inventory.wood += amount;

                if (nearestResource.amount <= 0) {
                    nearestResource.alive = false;
                }

                this.addEvent(`🪵 ${person.name} coletou madeira.`);
            }

            if (type === "stone") {
                const amount = Math.min(
                    CONFIG.inhabitants.stonePerRock,
                    nearestResource.amount
                );

                nearestResource.amount -= amount;
                person.inventory.stone += amount;

                if (nearestResource.amount <= 0) {
                    nearestResource.alive = false;
                }

                this.addEvent(`🪨 ${person.name} coletou pedras.`);
            }

            person.actionTimer = 2;
        }
    }

    movePerson(person) {
        const dx = person.targetX - person.x;
        const dy = person.targetY - person.y;

        const distanceToTarget = Math.hypot(dx, dy);

        if (distanceToTarget < 0.08) return;

        const speed = person.personality === "Explorador"
            ? 0.10
            : 0.075;

        person.x += (dx / distanceToTarget) * speed;
        person.y += (dy / distanceToTarget) * speed;

        person.x = Math.max(
            0.5,
            Math.min(this.width - 0.5, person.x)
        );

        person.y = Math.max(
            0.5,
            Math.min(this.height - 0.5, person.y)
        );
    }

    depositResources(person) {
        this.wood += person.inventory.wood;
        this.food += person.inventory.food;
        this.stone += person.inventory.stone;

        person.inventory.wood = 0;
        person.inventory.food = 0;
        person.inventory.stone = 0;

        person.action = "Armazenando recursos";
        person.actionTimer = 2;
    }

    tryBuildHouse() {
        const living = this.population.length;

        const capacity = Math.max(
            1,
            this.houses.length * CONFIG.inhabitants.housePopulation + 8
        );

        if (
            living > capacity &&
            this.wood >= CONFIG.inhabitants.houseCost
        ) {
            this.wood -= CONFIG.inhabitants.houseCost;

            const centerX = random(8, this.width - 8);
            const centerY = random(8, this.height - 8);

            this.houses.push({
                x: centerX,
                y: centerY
            });

            this.addEvent("🏠 A comunidade construiu uma nova casa!");
        }
    }

    yearlyUpdate() {
        for (const person of this.population) {
            if (!person.alive) continue;

            person.age += 1;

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
            this.addEvent(
                `📅 A civilização chegou ao ano ${this.year}.`
            );
        }
    }

    regrowResources() {
        const treeCount = this.trees.filter(tree => tree.alive).length;
        const bushCount = this.bushes.filter(bush => bush.alive).length;
        const stoneCount = this.stones.filter(stone => stone.alive).length;

        if (treeCount < CONFIG.world.initialTrees * 0.75) {
            for (let i = 0; i < 3; i++) {
                this.trees.push({
                    x: random(1, this.width - 1),
                    y: random(1, this.height - 1),
                    amount: 3,
                    alive: true
                });
            }
        }

        if (bushCount < CONFIG.world.initialBushes * 0.75) {
            for (let i = 0; i < 4; i++) {
                this.bushes.push({
                    x: random(1, this.width - 1),
                    y: random(1, this.height - 1),
                    amount: 3,
                    alive: true
                });
            }
        }

        if (stoneCount < CONFIG.world.initialStones * 0.75) {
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
        const adults = this.population.filter(person =>
            person.alive &&
            person.age >= 18 &&
            person.age <= 45
        );

        if (adults.length < 2 || this.food < 20) return;

        const chance = CONFIG.simulation.birthChance;

        if (Math.random() < chance) {
            const parent = adults[
                Math.floor(Math.random() * adults.length)
            ];

            const child = this.createPerson(
                parent.x + random(-1, 1),
                parent.y + random(-1, 1),
                parent
            );

            this.population.push(child);
            this.totalBirths++;

            this.addEvent(`👶 ${child.name} nasceu na comunidade.`);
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
            this.finish(
                "A simulação atingiu o limite de 500 anos."
            );
        }
    }

    finish(message) {
        this.running = false;
        this.finished = true;
        this.endMessage = message;
    }

    getStats() {
        return {
            population: this.population.length,
            year: this.year,
            food: Math.floor(this.food),
            wood: Math.floor(this.wood),
            stone: Math.floor(this.stone),
            houses: this.houses.length,
            births: this.totalBirths,
            deaths: this.totalDeaths,
            maximumPopulation: this.maximumPopulation
        };
    }
}
