
function random(min, max) {
    return Math.random() * (max - min) + min;
}

/*
 * AGRICULTURA
 *
 * Responsável por:
 * - Encontrar árvores frutíferas prontas.
 * - Colher frutas.
 * - Plantar novas árvores.
 * - Manter a quantidade de plantações conforme a população.
 */
export function workFarm(simulation, person) {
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
            const harvestedAmount = nearestPlant.fruit;

            person.inventory.food += harvestedAmount;

            nearestPlant.fruit = 0;
            nearestPlant.growth = 0;

            simulation.totalFruitHarvested++;

            // Registra a quantidade efetiva de comida produzida.
            if (!simulation.foodStats) {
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

            simulation.foodStats.totalFoodProducedByFarms += harvestedAmount;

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
