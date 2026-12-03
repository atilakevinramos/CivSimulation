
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
 * O sistema só muda a profissão dos habitantes quando
 * a quantidade necessária de trabalhadores de cada área
 * realmente muda.
 *
 * Isso evita mudanças visuais repentinas nos personagens.
 */
export function updateWorkforce(simulation) {
    const living = simulation.population.filter(person => person.alive);

    if (living.length === 0) return;

    const previousPopulation = simulation.lastWorkforcePopulation ?? 0;

    // Evita reorganizar a população por causa de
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

    // Define a parcela de trabalhadores dedicada à agricultura.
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

    /*
     * DISTRIBUIÇÃO DESEJADA
     *
     * Cada profissão possui uma quantidade-alvo.
     */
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
     * PRESERVAÇÃO DAS PROFISSÕES
     *
     * Primeiro mantemos os habitantes que já possuem
     * uma profissão e que cabem na quantidade desejada.
     */
    const retainedPeople = new Set();

    for (const role of roles) {
        const currentWorkers = living.filter(
            person => person.profession === role.profession
        );

        const keepCount = Math.min(
            currentWorkers.length,
            role.target
        );

        for (let i = 0; i < keepCount; i++) {
            retainedPeople.add(currentWorkers[i]);
        }
    }

    /*
     * Os habitantes sem profissão ou excedentes
     * formam o grupo disponível para novas atribuições.
     */
    const availableWorkers = shuffle(
        living.filter(person => !retainedPeople.has(person))
    );

    /*
     * Só preenche as vagas que realmente estão faltando.
     * Quem já está na profissão correta permanece nela.
     */
    for (const role of roles) {
        const currentCount = living.filter(
            person =>
                retainedPeople.has(person) &&
                person.profession === role.profession
        ).length;

        let vacancies = role.target - currentCount;

        while (vacancies > 0 && availableWorkers.length > 0) {
            const person = availableWorkers.shift();

            person.profession = role.profession;

            vacancies--;
        }
    }
}
