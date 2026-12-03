
import {
    getResourceBalance,
    getFoodStorageCapacity
} from "./simulation-economy.js";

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
 * Cada facção administra suas próprias plantações.
 * Habitantes sem facção utilizam plantações comunitárias.
 */
export function workFarm(simulation, person) {
    ensureFoodStats(simulation);

    const factionId = person.factionId ?? null;

    const factionMembers = simulation.population.filter(
        inhabitant =>
            inhabitant.alive &&
            (inhabitant.factionId ?? null) === factionId
    );

    const population = factionMembers.length;

    if (population === 0) return;

    // Considera somente os alimentos carregados pelos
    // habitantes da mesma organização.
    const carriedFood = factionMembers.reduce(
        (total, inhabitant) =>
            total + (inhabitant.inventory.food || 0),
        0
    );

    const storedFood = getResourceBalance(
        simulation,
        factionId,
        "food"
    );

    const foodCapacity = getFoodStorageCapacity(
        simulation,
        factionId
    );

    if (storedFood + carriedFood >= foodCapacity) {
        person.action = "Aguardando espaço no armazém";
        person.actionTimer = 3;
        return;
    }

    /*
     * COLHEITA
     *
     * O agricultor procura apenas plantações pertencentes
     * à sua própria facção ou ao estoque comunitário.
     */
    const availablePlants = simulation.fruitPlants.filter(plant =>
        plant.alive &&
        plant.fruit > 0 &&
        (plant.factionId ?? null) === factionId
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
     * Cada organização mantém uma quantidade de árvores
     * proporcional ao tamanho da sua própria população.
     */
    const existingPlants = simulation.fruitPlants.filter(plant =>
        plant.alive &&
        (plant.factionId ?? null) === factionId
    ).length;

    const desiredPlants = Math.max(
        2,
        Math.ceil(population / 6)
    );

    if (existingPlants < desiredPlants) {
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
                factionId,
                plantedYear: simulation.year
            });

            simulation.totalFruitTreesPlanted++;

            delete person.farmTargetX;
            delete person.farmTargetY;

            person.action = "Plantando árvore frutífera";
            person.actionTimer = 3;

            if (simulation.totalFruitTreesPlanted <= 8) {
                simulation.addEvent(
                    `🌱 ${person.name} plantou uma árvore frutífera para sua organização.`
                );
            }
        }

        return;
    }

    /*
     * COLETA ALTERNATIVA
     *
     * Enquanto as plantações amadurecem, o agricultor
     * também pode coletar alimentos naturais.
     */
    simulation.findResource(
        person,
        simulation.bushes,
        "food",
        "Aguardando frutos / coletando alimentos"
    );
}
