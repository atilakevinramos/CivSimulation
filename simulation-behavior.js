
import { CONFIG } from "./data.js";
import { updateWorkforce } from "./simulation-workforce.js";
import { workFarm } from "./simulation-agriculture.js";

function random(min, max) {
    return Math.random() * (max - min) + min;
}

/*
 * ESTATÍSTICAS ECONÔMICAS
 *
 * Guarda os dados necessários para entender
 * como a civilização produz e consome alimentos.
 */
function ensureFoodStats(simulation) {
    if (simulation.foodStats) return;

    simulation.foodStats = {
        totalFoodCollectedFromBushes: 0,
        totalFoodProducedByFarms: 0,
        totalFoodConsumed: 0,
        totalFoodWithdrawnFromStorage: 0,
        totalFoodDeposited: 0,

        hungerEpisodes: 0,
        hungerPersonTicks: 0,
        criticalHungerPersonTicks: 0,

        foodCrisisTicks: 0,
        firstFoodCrisisYear: null,
        firstFoodCrisisPopulation: null,
        firstFoodCrisisTick: null,
        lastFoodCrisisTick: null,

        professionTicks: {
            farmer: 0,
            foodCollector: 0,
            lumberjack: 0,
            miner: 0,
            unassigned: 0
        }
    };
}

/*
 * NECESSIDADES INDIVIDUAIS
 */
export function updateNeeds(simulation, person) {
    ensureFoodStats(simulation);

    const previousHunger = person.hunger;

    person.hunger = Math.min(
        100,
        person.hunger + simulation.difficulty.hungerRate
    );

    person.thirst = Math.min(
        100,
        person.thirst + simulation.difficulty.thirstRate
    );

    person.energy = Math.max(
        0,
        person.energy - CONFIG.inhabitants.energyLoss
    );

    // Registra quando o habitante entra em estado de fome.
    if (previousHunger < 35 && person.hunger >= 35) {
        simulation.foodStats.hungerEpisodes++;
    }

    // Conta o tempo acumulado em situação de fome.
    if (person.hunger >= 35) {
        simulation.foodStats.hungerPersonTicks++;
    }

    // Conta separadamente os períodos de fome crítica.
    if (person.hunger >= 90) {
        simulation.foodStats.criticalHungerPersonTicks++;
    }

    if (person.hunger >= 90) {
        person.health -= simulation.difficulty.healthDamage;
    }

    if (person.thirst >= 90) {
        person.health -= simulation.difficulty.healthDamage * 1.2;
    }

    if (person.energy <= 0) {
        person.health -= 0.03;
    }

    if (person.health <= 0) {
        person.alive = false;
        simulation.totalDeaths++;

        let cause = "health";

        if (person.thirst >= 90) {
            cause = "thirst";
        } else if (person.hunger >= 90) {
            cause = "hunger";
        } else if (person.energy <= 0) {
            cause = "exhaustion";
        }

        simulation.deathCauses[cause]++;

        const causeNames = {
            thirst: "desidratação",
            hunger: "fome",
            exhaustion: "exaustão",
            health: "problemas de saúde"
        };

        simulation.addEvent(
            `💀 ${person.name} faleceu por ${causeNames[cause]}.`
        );
    }
}

/*
 * DECISÕES DOS HABITANTES
 */
export function makeDecision(simulation, person) {
    ensureFoodStats(simulation);

    updateWorkforce(simulation);

    // Registra o trabalho realizado por cada profissão.
    const profession = person.profession;

    if (profession === "Agricultor") {
        simulation.foodStats.professionTicks.farmer++;
    } else if (profession === "Coletor de alimentos") {
        simulation.foodStats.professionTicks.foodCollector++;
    } else if (profession === "Lenhador") {
        simulation.foodStats.professionTicks.lumberjack++;
    } else if (profession === "Minerador") {
        simulation.foodStats.professionTicks.miner++;
    } else {
        simulation.foodStats.professionTicks.unassigned++;
    }

    const population = simulation.population.filter(
        inhabitant => inhabitant.alive
    ).length;

    // Considera também a comida que os habitantes estão carregando.
    const carriedFood = simulation.population.reduce(
        (total, inhabitant) =>
            total + (inhabitant.alive ? inhabitant.inventory.food : 0),
        0
    );

    const availableFood = simulation.food + carriedFood;
    const criticalFoodLevel = population * 0.75;

    // Registra o início e a duração das crises alimentares.
    if (availableFood < criticalFoodLevel && population > 0) {
        const stats = simulation.foodStats;

        if (stats.firstFoodCrisisYear === null) {
            stats.firstFoodCrisisYear = simulation.year;
            stats.firstFoodCrisisPopulation = population;
            stats.firstFoodCrisisTick = simulation.tick;
        }

        // Conta apenas uma vez por tick, mesmo com vários habitantes.
        if (stats.lastFoodCrisisTick !== simulation.tick) {
            stats.foodCrisisTicks++;
            stats.lastFoodCrisisTick = simulation.tick;
        }
    }

    // A sede continua sendo uma necessidade prioritária.
    if (person.thirst >= 35) {
        simulation.findWater(person);
        return;
    }

    // O próprio habitante tenta se alimentar antes de trabalhar.
    if (person.hunger >= 35) {
        if (person.inventory.food > 0) {
            simulation.eat(person);
            return;
        }

        if (simulation.food > 0) {
            const amount = Math.min(2, simulation.food);

            simulation.food -= amount;
            person.inventory.food += amount;

            simulation.foodStats.totalFoodWithdrawnFromStorage += amount;

            simulation.eat(person);
            return;
        }

        simulation.findResource(
            person,
            simulation.bushes,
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

    // Recursos carregados são levados ao estoque comunitário.
    const hasFoodStorageSpace =
        simulation.food < simulation.getFoodCapacity();

    if (
        person.inventory.wood >= 3 ||
        person.inventory.stone >= 3 ||
        (person.inventory.food > 0 && hasFoodStorageSpace)
    ) {
        simulation.depositResources(person);
        return;
    }

    const foodReserveTarget = Math.min(
        population * 4,
        simulation.getFoodCapacity()
    );

    /*
     * CRISE ALIMENTAR
     *
     * Quando a comida fica extremamente baixa,
     * os trabalhadores que não são agricultores
     * priorizam a coleta de alimentos naturais.
     */
    if (
        availableFood < criticalFoodLevel &&
        person.profession !== "Agricultor"
    ) {
        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Buscando alimentos urgentemente"
        );

        return;
    }

    /*
     * AGRICULTURA
     */
    if (person.profession === "Agricultor") {
        workFarm(simulation, person);
        return;
    }

    /*
     * RESERVA DE SOBREVIVÊNCIA
     */
    if (
        person.profession === "Coletor de alimentos" &&
        availableFood < foodReserveTarget
    ) {
        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Coletando alimentos"
        );

        return;
    }

    /*
     * ESPECIALIZAÇÃO: LENHADORES
     */
    if (
        person.profession === "Lenhador" &&
        simulation.wood < population * 5
    ) {
        simulation.findResource(
            person,
            simulation.trees,
            "wood",
            "Coletando madeira"
        );

        return;
    }

    /*
     * ESPECIALIZAÇÃO: MINERADORES
     */
    if (
        person.profession === "Minerador" &&
        simulation.stone < population * 4
    ) {
        simulation.findResource(
            person,
            simulation.stones,
            "stone",
            "Coletando pedras"
        );

        return;
    }

    /*
     * QUANDO A RESERVA DE COMIDA ESTÁ COMPLETA
     */
    if (person.profession === "Coletor de alimentos") {
        if (simulation.wood < population * 5) {
            simulation.findResource(
                person,
                simulation.trees,
                "wood",
                "Ajudando na coleta de madeira"
            );
            return;
        }

        if (simulation.stone < population * 4) {
            simulation.findResource(
                person,
                simulation.stones,
                "stone",
                "Ajudando na coleta de pedras"
            );
            return;
        }
    }

    /*
     * PLANO ALTERNATIVO
     */
    if (availableFood < foodReserveTarget) {
        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Coletando alimentos"
        );
        return;
    }

    if (simulation.wood < population * 5) {
        simulation.findResource(
            person,
            simulation.trees,
            "wood",
            "Coletando madeira"
        );
        return;
    }

    if (simulation.stone < population * 4) {
        simulation.findResource(
            person,
            simulation.stones,
            "stone",
            "Coletando pedras"
        );
        return;
    }

    person.action = "Explorando";
    person.targetX = random(1, simulation.width - 1);
    person.targetY = random(1, simulation.height - 1);
    person.actionTimer = 2;
}

/*
 * BUSCA DE ÁGUA
 */
export function findWater(simulation, person) {
    let nearestSource = null;
    let nearestDistanceSquared = Infinity;

    for (const source of simulation.waterSources) {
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
        person.targetX = random(1, simulation.width - 1);
        person.targetY = random(1, simulation.height - 1);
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
    }
}

/*
 * ALIMENTAÇÃO
 */
export function eat(simulation, person) {
    if (person.inventory.food <= 0) return;

    person.inventory.food--;

    ensureFoodStats(simulation);
    simulation.foodStats.totalFoodConsumed++;

    person.hunger = Math.max(
        0,
        person.hunger - CONFIG.inhabitants.foodValue
    );

    person.health = Math.min(100, person.health + 2);
    person.action = "Comendo";
    person.actionTimer = 1;
}

/*
 * COLETA DE RECURSOS
 */
export function findResource(simulation, person, resources, type, action) {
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
        person.targetX = random(1, simulation.width - 1);
        person.targetY = random(1, simulation.height - 1);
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

            ensureFoodStats(simulation);
            simulation.foodStats.totalFoodCollectedFromBushes += amount;
        }

        if (type === "wood") {
            const amount = Math.min(
                CONFIG.inhabitants.woodPerTree,
                nearestResource.amount
            );

            nearestResource.amount -= amount;
            person.inventory.wood += amount;
        }

        if (type === "stone") {
            const amount = Math.min(
                CONFIG.inhabitants.stonePerRock,
                nearestResource.amount
            );

            nearestResource.amount -= amount;
            person.inventory.stone += amount;
        }

        if (nearestResource.amount <= 0) {
            nearestResource.alive = false;
        }

        person.actionTimer = 1;
    }
}

/*
 * MOVIMENTAÇÃO
 */
export function movePerson(simulation, person) {
    const dx = person.targetX - person.x;
    const dy = person.targetY - person.y;

    const distance = Math.hypot(dx, dy);

    if (distance < 0.025) return;

    const personalityBonus = person.personality === "Explorador"
        ? 1.15
        : 1;

    const speed = CONFIG.inhabitants.movementSpeed * personalityBonus;

    person.x += (dx / distance) * speed;
    person.y += (dy / distance) * speed;

    person.x = Math.max(0.5, Math.min(simulation.width - 0.5, person.x));
    person.y = Math.max(0.5, Math.min(simulation.height - 0.5, person.y));
}

/*
 * ARMAZENAMENTO COMUNITÁRIO
 */
export function depositResources(simulation, person) {
    simulation.wood += person.inventory.wood;
    simulation.stone += person.inventory.stone;

    const availableFoodSpace = Math.max(
        0,
        simulation.getFoodCapacity() - simulation.food
    );

    const foodToStore = Math.min(
        person.inventory.food,
        availableFoodSpace
    );

    simulation.food += foodToStore;
    person.inventory.food -= foodToStore;

    ensureFoodStats(simulation);
    simulation.foodStats.totalFoodDeposited += foodToStore;

    person.inventory.wood = 0;
    person.inventory.stone = 0;

    person.action = person.inventory.food > 0
        ? "Armazém cheio"
        : "Armazenando recursos";

    person.actionTimer = 1;
}
