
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
 * As profissões são preservadas sempre que possível.
 *
 * A verificação acontece apenas uma vez por tick,
 * evitando percorrer a população repetidamente.
 */
export function updateWorkforce(simulation) {

    // Evita executar novamente no mesmo ciclo.
    if (simulation.lastWorkforceCheckTick === simulation.tick) {
        return;
    }

    simulation.lastWorkforceCheckTick = simulation.tick;

    const living = simulation.population.filter(person => person.alive);

    if (living.length === 0) return;

    const previousPopulation = simulation.lastWorkforcePopulation ?? 0;

    // Evita reorganizar por causa de um único nascimento ou falecimento.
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

    let farmerShare;

    if (foodPerPerson < 3) {
        farmerShare = 0.40;
    } else if (foodPerPerson < 6) {
        farmerShare = 0.35;
    } else {
        farmerShare = 0.25;
    }

    const foodWorkers = Math.min(
        living.length,
        Math.max(1, Math.round(living.length * foodShare))
    );

    const farmerWorkers = living.length >= 8
        ? Math.min(
            foodWorkers,
            Math.max(1, Math.round(foodWorkers * farmerShare))
        )
        : 0;

    const collectorWorkers = foodWorkers - farmerWorkers;

    const woodWorkers = Math.min(
        living.length - foodWorkers,
        Math.round(living.length * woodShare)
    );

    const minerWorkers =
        living.length - farmerWorkers - collectorWorkers - woodWorkers;

    const roles = [
        {
            profession: "Agricultor",
            target: farmerWorkers
        },
        {
            profession: "Coletor de alimentos",
            target: collectorWorkers
        },
        {
            profession: "Lenhador",
            target: woodWorkers
        },
        {
            profession: "Minerador",
            target: minerWorkers
        }
    ];

    /*
     * AGRUPAMENTO DOS TRABALHADORES
     *
     * Percorremos a população uma única vez
     * para separar os habitantes por profissão.
     */
    const workersByProfession = new Map();

    for (const role of roles) {
        workersByProfession.set(role.profession, []);
    }

    for (const person of living) {
        const workers = workersByProfession.get(person.profession);

        if (workers) {
            workers.push(person);
        }
    }

    /*
     * PRESERVAÇÃO DAS PROFISSÕES
     */
    const retainedPeople = new Set();
    const retainedCounts = new Map();

    for (const role of roles) {
        const currentWorkers =
            workersByProfession.get(role.profession);

        const keepCount = Math.min(
            currentWorkers.length,
            role.target
        );

        retainedCounts.set(role.profession, keepCount);

        for (let i = 0; i < keepCount; i++) {
            retainedPeople.add(currentWorkers[i]);
        }
    }

    /*
     * HABITANTES DISPONÍVEIS
     */
    const availableWorkers = shuffle(
        living.filter(person => !retainedPeople.has(person))
    );

    /*
     * PREENCHIMENTO DAS VAGAS
     *
     * Mantém as profissões existentes sempre que possível.
     */
    let workerIndex = 0;

    for (const role of roles) {
        const currentCount =
            retainedCounts.get(role.profession) || 0;

        let vacancies = role.target - currentCount;

        while (
            vacancies > 0 &&
            workerIndex < availableWorkers.length
        ) {
            const person = availableWorkers[workerIndex];

            workerIndex++;

            person.profession = role.profession;

            vacancies--;
        }
    }
}
