function random(min, max) {
    return Math.random() * (max - min) + min;
}

/*
 * ESTATÍSTICAS ECONÔMICAS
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
 * AGRICULTURA
 *
 * Responsável por:
 * - Encontrar árvores frutíferas prontas.
 * - Colher frutas.
 * - Plantar novas árvores.
 * - Manter a quantidade de plantações conforme
 *   a população total da civilização.
 */
export function workFarm(simulation, person) {
    ensureFoodStats(simulation);

    const population = simulation.population.filter(
        inhabitant => inhabitant.alive
    ).length;

    if (population === 0) return;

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

    /*
     * COLHEITA
     *
     * Todas as árvores frutíferas podem ser utilizadas
     * pelos agricultores da civilização.
     */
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

            simulation.foodStats.totalFoodProducedByFarms += harvestedAmount;

            person.action = "Colheita realizada";
            person.actionTimer = 2;
        }

        return;
    }

    /*
     * PLANEJAMENTO DAS PLANTAÇÕES
     *
     * A quantidade de árvores acompanha a população total,
     * sem depender da divisão em facções.
     */
    const existingPlants = simulation.fruitPlants.filter(plant =>
        plant.alive
    ).length;

    const desiredPlants = Math.max(
        2,
        Math.ceil(population / 6)
    );

    if (existingPlants < desiredPlants) {
        // Escolhe um novo local somente se ainda não houver
        // um destino de plantio definido para este agricultor.
        if (
            typeof person.farmTargetX !== "number" ||
            typeof person.farmTargetY !== "number"
        ) {
            const position = simulation.findAvailablePosition(
                2,
                simulation.width - 2,
                2,
                simulation.height - 2,
                0.55
            );

            if (!position) {
                person.action = "Procurando terreno livre";
                person.actionTimer = 3;
                return;
            }

            person.farmTargetX = position.x;
            person.farmTargetY = position.y;
        }

        person.targetX = person.farmTargetX;
        person.targetY = person.farmTargetY;
        person.action = "Preparando plantação";

        const distance = Math.hypot(
            person.x - person.farmTargetX,
            person.y - person.farmTargetY
        );

        if (distance < 0.8) {
            // O terreno pode ter sido ocupado enquanto o
            // agricultor caminhava até o destino.
            const stillAvailable = simulation.isPositionAvailable(
                person.farmTargetX,
                person.farmTargetY,
                0.55
            );

            if (!stillAvailable) {
                delete person.farmTargetX;
                delete person.farmTargetY;

                person.action = "Procurando outro terreno";
                person.actionTimer = 2;
                return;
            }

            simulation.fruitPlants.push({
                x: person.farmTargetX,
                y: person.farmTargetY,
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

    /*
     * COLETA ALTERNATIVA
     *
     * Enquanto as plantações amadurecem, o agricultor
     * também ajuda a coletar alimentos naturais.
     */
    simulation.findResource(
        person,
        simulation.bushes,
        "food",
        "Aguardando frutos / coletando alimentos"
    );
}