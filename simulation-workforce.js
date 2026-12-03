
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
 * As profissões permanecem estáveis por mais tempo.
 * A distribuição considera:
 * - População atual.
 * - Quantidade de comida disponível.
 * - Necessidade de madeira.
 * - Necessidade de outros recursos.
 */
export function updateWorkforce(simulation) {
    const living = simulation.population.filter(person => person.alive);

    if (living.length === 0) return;

    const previousPopulation = simulation.lastWorkforcePopulation ?? 0;

    // Evita reorganizar toda a população por causa de
    // um único nascimento ou falecimento.
    const populationChangeThreshold = Math.max(
        3,
        Math.ceil(previousPopulation * 0.10)
    );

    const populationChanged =
        previousPopulation === 0 ||
        Math.abs(living.length - previousPopulation) >= populationChangeThreshold;

    // Uma reorganização normal acontece uma vez por ano.
    const updateInterval = CONFIG.simulation.yearLength || 300;

    const updateIntervalPassed =
        simulation.lastWorkforceUpdate === undefined ||
        simulation.tick - simulation.lastWorkforceUpdate >= updateInterval;

    if (!populationChanged && !updateIntervalPassed) {
        return;
    }

    simulation.lastWorkforceUpdate = simulation.tick;
    simulation.lastWorkforcePopulation = living.length;

    simulation.foodReserveTarget = living.length * 5;

    const carriedFood = living.reduce(
        (total, person) => total + person.inventory.food,
        0
    );

    const foodPerPerson =
        (simulation.food + carriedFood) / living.length;

    let foodShare;
    let woodShare;

    if (foodPerPerson < 1.5) {
        foodShare = 0.85;
        woodShare = 0.08;
    } else if (foodPerPerson < 3) {
        foodShare = 0.78;
        woodShare = 0.10;
    } else if (foodPerPerson < 5) {
        foodShare = 0.68;
        woodShare = 0.15;
    } else if (foodPerPerson < 8) {
        foodShare = 0.52;
        woodShare = 0.23;
    } else {
        foodShare = 0.38;
        woodShare = 0.30;
    }

    // Quando há escassez, uma parcela maior dos trabalhadores
    // responsáveis pela comida fica dedicada à agricultura.
    let farmerShare;

    if (foodPerPerson < 3) {
        farmerShare = 0.40;
    } else if (foodPerPerson < 6) {
        farmerShare = 0.35;
    } else {
        farmerShare = 0.25;
    }

    const workers = shuffle(living);

    const foodWorkers = Math.min(
        workers.length,
        Math.max(1, Math.round(workers.length * foodShare))
    );

    const farmerWorkers = living.length >= 8
        ? Math.min(
            foodWorkers,
            Math.max(1, Math.round(foodWorkers * farmerShare))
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
}
