import { CONFIG } from "./data.js";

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

/*
 * DISTRIBUIÇÃO DINÂMICA DE TRABALHO
 */
function updateWorkforce(simulation) {
    const living = simulation.population.filter(person => person.alive);

    if (living.length === 0) return;

    const populationChanged =
        simulation.lastWorkforcePopulation !== living.length;

    const updateIntervalPassed =
        simulation.tick - (simulation.lastWorkforceUpdate ?? -Infinity) >= 30;

    if (!populationChanged && !updateIntervalPassed) {
        return;
    }

    simulation.lastWorkforceUpdate = simulation.tick;
    simulation.lastWorkforcePopulation = living.length;

    simulation.foodReserveTarget = living.length * 4;

    const carriedFood = living.reduce(
        (total, person) => total + person.inventory.food,
        0
    );

    const foodPerPerson =
        (simulation.food + carriedFood) / living.length;

    let foodShare;
    let woodShare;

    if (foodPerPerson < 0.75) {
        foodShare = 0.80;
        woodShare = 0.10;
    } else if (foodPerPerson < 1.5) {
        foodShare = 0.70;
        woodShare = 0.15;
    } else if (foodPerPerson < 3) {
        foodShare = 0.60;
        woodShare = 0.20;
    } else if (foodPerPerson < 5) {
        foodShare = 0.50;
        woodShare = 0.25;
    } else if (foodPerPerson < 8) {
        foodShare = 0.35;
        woodShare = 0.35;
    } else {
        foodShare = 0.25;
        woodShare = 0.40;
    }

    const workers = shuffle(living);

    const foodWorkers = Math.min(
        workers.length,
        Math.max(1, Math.round(workers.length * foodShare))
    );

    const farmerWorkers = living.length >= 8
        ? Math.min(
            foodWorkers,
            Math.max(1, Math.round(foodWorkers * 0.25))
        )
        : 0;

    const collectorWorkers = foodWorkers - farmerWorkers;

    const woodWorkers = Math.min(
        workers.length - foodWorkers,
        Math.round(workers.length * woodShare)
    );

    workers.forEach((person, index) => {
        if (index < farmerWorkers) {
            person.profession = "Agricultor";
        } else if (index < farmerWorkers + collectorWorkers) {
            person.profession = "Coletor de alimentos";
        } else if (index < foodWorkers + woodWorkers) {
            person.profession = "Lenhador";
        } else {
            person.profession = "Minerador";
        }
    });

    // Cada facção com pelo menos quatro integrantes tenta manter
    // ao menos um agricultor entre seus membros.
    for (const faction of simulation.factions) {
        const members = living.filter(person =>
            person.factionId === faction.id
        );

        if (
            members.length >= 4 &&
            !members.some(person => person.profession === "Agricultor")
        ) {
            shuffle(members)[0].profession = "Agricultor";
        }
    }
}

/*
 * NECESSIDADES INDIVIDUAIS
 */
export function updateNeeds(simulation, person) {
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
    updateWorkforce(simulation);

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
    // Agora até pequenas quantidades de alimento podem ser entregues.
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

    const population = simulation.population.filter(
        inhabitant => inhabitant.alive
    ).length;

    // Considera também a comida que os habitantes estão carregando.
    const carriedFood = simulation.population.reduce(
        (total, inhabitant) =>
            total + (inhabitant.alive ? inhabitant.inventory.food : 0),
        0
    );

    const foodReserveTarget = Math.min(
        population * 4,
        simulation.getFoodCapacity()
    );

    const criticalFoodLevel = population * 0.75;

    /*
     * CRISE ALIMENTAR
     *
     * Quando a comida fica extremamente baixa,
     * os trabalhadores que não são agricultores
     * priorizam a coleta de alimentos naturais.
     */
    if (
        simulation.food + carriedFood < criticalFoodLevel &&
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
        simulation.food + carriedFood < foodReserveTarget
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
    if (simulation.food + carriedFood < foodReserveTarget) {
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
 * AGRICULTURA
 */
function workFarm(simulation, person) {
    // Se o estoque já está cheio, o agricultor aguarda
    // até que a comunidade consuma parte dos alimentos.
    const carriedFood = simulation.population.reduce(
        (total, inhabitant) =>
            total + (inhabitant.alive ? inhabitant.inventory.food : 0),
        0
    );

    if (simulation.food + carriedFood >= simulation.getFoodCapacity()) {
        person.action = "Aguardando espaço no armazém";
        person.actionTimer = 3;
        return;
    }

    // Procura uma árvore frutífera pronta para a colheita.
    const availablePlants = simulation.fruitPlants.filter(plant =>
        plant.alive && plant.fruit > 0
    );

    let nearestPlant = null;
    let nearestDistanceSquared = Infinity;

    for (const plant of availablePlants) {
        const dx = person.x - plant.x;
        const dy = person.y - plant.y;
        const distanceSquared = dx * dx + dy * dy;

        if (distanceSquared < nearestDistanceSquared) {
            nearestDistanceSquared = distanceSquared;
            nearestPlant = plant;
        }
    }

    // Se encontrou uma árvore com frutas, vai até ela.
    if (nearestPlant) {
        person.targetX = nearestPlant.x;
        person.targetY = nearestPlant.y;
        person.action = "Colhendo frutas";

        if (nearestDistanceSquared < 0.64) {
            person.inventory.food += nearestPlant.fruit;

            nearestPlant.fruit = 0;
            nearestPlant.growth = 0;

            simulation.totalFruitHarvested++;

            person.action = "Colheita realizada";
            person.actionTimer = 2;
        }

        return;
    }

    // Calcula quantas plantações a facção ou comunidade precisa.
    const factionMembers = simulation.population.filter(inhabitant =>
        inhabitant.alive &&
        inhabitant.factionId === person.factionId
    );

    const factionPopulation = Math.max(1, factionMembers.length);

    const existingPlants = simulation.fruitPlants.filter(plant =>
        plant.alive &&
        plant.factionId === person.factionId
    ).length;

    const desiredPlants = Math.max(
        2,
        Math.ceil(factionPopulation * 0.35)
    );

    // Se faltam árvores frutíferas, o agricultor planta uma nova.
    if (existingPlants < desiredPlants) {
        if (
            typeof person.farmTargetX !== "number" ||
            typeof person.farmTargetY !== "number"
        ) {
            person.farmTargetX = random(2, simulation.width - 2);
            person.farmTargetY = random(2, simulation.height - 2);
        }

        person.targetX = person.farmTargetX;
        person.targetY = person.farmTargetY;
        person.action = "Preparando plantação";

        const distance = Math.hypot(
            person.x - person.farmTargetX,
            person.y - person.farmTargetY
        );

        if (distance < 0.8) {
            simulation.fruitPlants.push({
                x: person.x,
                y: person.y,
                growth: 0,
                fruit: 0,
                alive: true,
                factionId: person.factionId,
                plantedYear: simulation.year
            });

            simulation.totalFruitTreesPlanted++;

            delete person.farmTargetX;
            delete person.farmTargetY;

            person.action = "Plantando árvore frutífera";
            person.actionTimer = 3;

            if (simulation.totalFruitTreesPlanted <= 8) {
                simulation.addEvent(
                    `🌱 ${person.name} plantou uma árvore frutífera.`
                );
            }
        }

        return;
    }

    // Enquanto as plantações amadurecem, o agricultor
    // também pode ajudar na coleta de alimentos naturais.
    simulation.findResource(
        person,
        simulation.bushes,
        "food",
        "Aguardando frutos / coletando alimentos"
    );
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

    person.inventory.wood = 0;
    person.inventory.stone = 0;

    person.action = person.inventory.food > 0
        ? "Armazém cheio"
        : "Armazenando recursos";

    person.actionTimer = 1;
}