
import { CONFIG } from "./data.js";

const COUPLE_FORMATION_DISTANCE = 2.5;

function getParents(person) {
    const parents = [];

    const motherId = person.motherId ?? person.parentId ?? null;
    const fatherId = person.fatherId ?? null;

    if (motherId !== null) parents.push(motherId);
    if (fatherId !== null) parents.push(fatherId);

    return parents;
}

function areCloseRelatives(first, second) {
    if (first.id === second.id) return true;

    const firstParents = getParents(first);
    const secondParents = getParents(second);

    // Impede relacionamento entre pais e filhos.
    if (
        firstParents.includes(second.id) ||
        secondParents.includes(first.id)
    ) {
        return true;
    }

    // Impede relacionamento entre irmãos.
    return firstParents.some(parentId =>
        secondParents.includes(parentId)
    );
}

function findPartner(simulation, person) {
    let nearestPartner = null;
    let nearestDistance = COUPLE_FORMATION_DISTANCE;

    for (const candidate of simulation.population) {
        if (
            !candidate.alive ||
            candidate.partnerId != null ||
            candidate.id === person.id ||
            areCloseRelatives(person, candidate)
        ) {
            continue;
        }

        const validPair =
            (
                person.gender === "female" &&
                person.age >= 18 &&
                person.age <= 45 &&
                candidate.gender === "male" &&
                candidate.age >= 18 &&
                candidate.age <= 55
            ) ||
            (
                person.gender === "male" &&
                person.age >= 18 &&
                person.age <= 55 &&
                candidate.gender === "female" &&
                candidate.age >= 18 &&
                candidate.age <= 45
            );

        if (!validPair) continue;

        const distance = Math.hypot(
            person.x - candidate.x,
            person.y - candidate.y
        );

        if (distance <= nearestDistance) {
            nearestDistance = distance;
            nearestPartner = candidate;
        }
    }

    return nearestPartner;
}

/*
 * FORMAÇÃO DE CASAIS
 *
 * Casais são formados por proximidade.
 * Depois de formados, permanecem juntos até
 * o falecimento de um dos parceiros.
 */
export function formCouples(simulation) {
    const livingPeople = simulation.population.filter(
        person => person.alive
    );

    const peopleById = new Map(
        livingPeople.map(person => [person.id, person])
    );

    // Remove vínculos inválidos.
    for (const person of simulation.population) {
        if (person.partnerId == null) continue;

        const partner = peopleById.get(person.partnerId);

        if (
            !partner ||
            partner.partnerId !== person.id
        ) {
            person.partnerId = null;
            person.coupleSinceYear = null;
        }
    }

    const availablePeople = livingPeople.filter(person =>
        person.partnerId == null &&
        (
            (
                person.gender === "female" &&
                person.age >= 18 &&
                person.age <= 45
            ) ||
            (
                person.gender === "male" &&
                person.age >= 18 &&
                person.age <= 55
            )
        )
    );

    // Embaralha a ordem para distribuir as oportunidades.
    for (let i = availablePeople.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [
            availablePeople[i],
            availablePeople[j]
        ] = [
            availablePeople[j],
            availablePeople[i]
        ];
    }

    for (const person of availablePeople) {
        if (person.partnerId != null || !person.alive) {
            continue;
        }

        const partner = findPartner(simulation, person);

        if (!partner || partner.partnerId != null) {
            continue;
        }

        // Registra o relacionamento nos dois habitantes.
        person.partnerId = partner.id;
        partner.partnerId = person.id;

        person.coupleSinceYear = simulation.year;
        partner.coupleSinceYear = simulation.year;

        simulation.addEvent(
            `❤️ ${person.name} e ${partner.name} formaram um casal!`
        );
    }
}

/*
 * NASCIMENTO DE HABITANTES
 *
 * Somente casais registrados podem ter filhos.
 */
export function tryBirths(simulation) {
    formCouples(simulation);

    if (
        simulation.population.length >=
        simulation.settings.maximumPopulation
    ) {
        return;
    }

    if (simulation.food < 10) return;

    const couples = simulation.population.filter(person =>
        person.alive &&
        person.gender === "female" &&
        person.partnerId != null &&
        person.age >= 18 &&
        person.age <= 45 &&
        person.reproductionCooldown === 0
    );

    for (const mother of couples) {
        if (
            simulation.population.length >=
            simulation.settings.maximumPopulation
        ) {
            break;
        }

        const father = simulation.population.find(person =>
            person.id === mother.partnerId &&
            person.alive &&
            person.gender === "male" &&
            person.partnerId === mother.id &&
            person.age >= 18 &&
            person.age <= 55 &&
            person.reproductionCooldown === 0
        );

        if (!father) continue;

        if (areCloseRelatives(mother, father)) continue;

        if (Math.random() > simulation.birthChance) {
            continue;
        }

        // Procura espaço livre perto da mãe.
        let position = simulation.findAvailablePosition(
            mother.x - 1.2,
            mother.x + 1.2,
            mother.y - 1.2,
            mother.y + 1.2,
            0.20
        );

        // Se não encontrar, procura em outra região.
        if (!position) {
            position = simulation.findAvailablePosition(
                1,
                simulation.width - 1,
                1,
                simulation.height - 1,
                0.20
            );
        }

        if (!position) continue;

        const child = simulation.createPerson(
            position.x,
            position.y,
            mother
        );

        // Registra os dois pais.
        child.motherId = mother.id;
        child.fatherId = father.id;

        simulation.population.push(child);

        mother.reproductionCooldown = 3;
        father.reproductionCooldown = 3;

        simulation.totalBirths++;

        simulation.addEvent(
            `👶 ${child.name} nasceu! Pais: ${mother.name} e ${father.name}.`
        );
    }
}
