
import { CONFIG } from "./data.js";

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
 *
 * Define a profissão dos habitantes conforme:
 * - População atual.
 * - Quantidade de comida disponível.
 * - Necessidade de madeira.
 * - Necessidade de outros recursos.
 */
export function updateWorkforce(simulation) {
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
