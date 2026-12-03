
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

export function yearlyUpdate(simulation) {
    for (const person of simulation.population) {
        if (!person.alive) continue;

        person.age += 1;

        if (person.reproductionCooldown > 0) {
            person.reproductionCooldown--;
        }

        if (person.age >= CONFIG.simulation.maximumAge) {
            person.alive = false;
            simulation.totalDeaths++;

            simulation.addEvent(
                `🕯️ ${person.name} faleceu aos ${Math.floor(person.age)} anos.`
            );
        }
    }

    simulation.regrowResources();
    simulation.tryBirths();

    if (simulation.year % CONFIG.factions.updateInterval === 0) {
        simulation.updateFactions();
    }

    if (simulation.year % 5 === 0) {
        simulation.addEvent(
            `📅 A civilização chegou ao ano ${simulation.year}.`
        );
    }
}

export function regrowResources(simulation) {
    let treeCount = 0;
    let bushCount = 0;
    let stoneCount = 0;

    for (const item of simulation.trees) {
        if (item.alive) treeCount++;
    }

    for (const item of simulation.bushes) {
        if (item.alive) bushCount++;
    }

    for (const item of simulation.stones) {
        if (item.alive) stoneCount++;
    }

    const multiplier = simulation.getResourceMultiplier();
    const resourceScale = simulation.resourceScale ?? 1;

    const treeTarget =
        CONFIG.world.initialTrees * multiplier * resourceScale;

    const bushTarget =
        CONFIG.world.initialBushes * multiplier * resourceScale;

    const stoneTarget =
        CONFIG.world.initialStones * multiplier * resourceScale;

    if (treeCount < treeTarget * 0.75) {
        const amount = Math.max(1, Math.round(3 * resourceScale));

        for (let i = 0; i < amount; i++) {
            simulation.trees.push({
                x: random(1, simulation.width - 1),
                y: random(1, simulation.height - 1),
                amount: 3,
                alive: true
            });
        }
    }

    if (bushCount < bushTarget * 0.75) {
        const amount = Math.max(1, Math.round(4 * resourceScale));

        for (let i = 0; i < amount; i++) {
            simulation.bushes.push({
                x: random(1, simulation.width - 1),
                y: random(1, simulation.height - 1),
                amount: 3,
                alive: true
            });
        }
    }

    if (stoneCount < stoneTarget * 0.75) {
        const amount = Math.max(1, Math.round(2 * resourceScale));

        for (let i = 0; i < amount; i++) {
            simulation.stones.push({
                x: random(1, simulation.width - 1),
                y: random(1, simulation.height - 1),
                amount: 3,
                alive: true
            });
        }
    }
}

export function tryBirths(simulation) {
    if (
        simulation.population.length >=
        simulation.settings.maximumPopulation
    ) {
        return;
    }

    if (simulation.food < 10) return;

    const females = shuffle(simulation.population.filter(person =>
        person.alive &&
        person.gender === "female" &&
        person.age >= 18 &&
        person.age <= 45 &&
        person.reproductionCooldown === 0
    ));

    const males = shuffle(simulation.population.filter(person =>
        person.alive &&
        person.gender === "male" &&
        person.age >= 18 &&
        person.age <= 55 &&
        person.reproductionCooldown === 0
    ));

    const pairs = Math.min(females.length, males.length);

    for (let i = 0; i < pairs; i++) {
        if (
            simulation.population.length >=
            simulation.settings.maximumPopulation
        ) {
            break;
        }

        const mother = females[i];
        const father = males[i];

        if (Math.random() > simulation.birthChance) continue;

        const child = simulation.createPerson(
            mother.x + random(-0.5, 0.5),
            mother.y + random(-0.5, 0.5),
            mother
        );

        simulation.population.push(child);

        mother.reproductionCooldown = 3;
        father.reproductionCooldown = 3;

        simulation.totalBirths++;

        simulation.addEvent(
            `👶 ${child.name} nasceu! Pais: ${mother.name} e ${father.name}.`
        );
    }
}

// -----------------------------------------------------
// GRUPOS E FACÇÕES
// -----------------------------------------------------

export function updateFactions(simulation) {
    const livingIds = new Set(
        simulation.population.map(person => person.id)
    );

    // Atualiza os integrantes das organizações existentes.
    for (const faction of simulation.factions) {
        faction.members = faction.members.filter(id => livingIds.has(id));
    }

    // Remove organizações que perderam todos os integrantes.
    simulation.factions = simulation.factions.filter(faction => {
        if (faction.members.length >= 2) return true;

        for (const person of simulation.population) {
            if (person.factionId === faction.id) {
                person.factionId = null;
            }
        }

        simulation.addEvent(
            `🏕️ O grupo ${faction.name} deixou de existir.`
        );

        return false;
    });

    // Calcula o centro de cada grupo e permite a entrada de vizinhos.
    for (const faction of simulation.factions) {
        const members = simulation.population.filter(person =>
            faction.members.includes(person.id)
        );

        if (members.length === 0) continue;

        const center = simulation.getGroupCenter(members);

        for (const person of simulation.population) {
            if (person.factionId !== null) continue;

            const distance = Math.hypot(
                person.x - center.x,
                person.y - center.y
            );

            if (distance <= CONFIG.factions.joiningDistance) {
                person.factionId = faction.id;
                faction.members.push(person.id);

                simulation.addEvent(
                    `🤝 ${person.name} se juntou ao grupo ${faction.name}.`
                );
            }
        }
    }

    // Procura habitantes sem grupo que estejam próximos uns dos outros.
    const unaffiliated = simulation.population.filter(
        person => person.factionId === null
    );

    const visited = new Set();

    for (const person of unaffiliated) {
        if (visited.has(person.id)) continue;

        const cluster = [];
        const queue = [person];

        visited.add(person.id);

        while (queue.length > 0) {
            const current = queue.shift();
            cluster.push(current);

            for (const candidate of unaffiliated) {
                if (visited.has(candidate.id)) continue;

                const distance = Math.hypot(
                    current.x - candidate.x,
                    current.y - candidate.y
                );

                if (distance <= CONFIG.factions.formationDistance) {
                    visited.add(candidate.id);
                    queue.push(candidate);
                }
            }
        }

        if (cluster.length >= CONFIG.factions.groupMinimum) {
            simulation.createFaction(cluster);
        }
    }

    // Atualiza o tipo de organização conforme seu tamanho.
    for (const faction of simulation.factions) {
        const previousType = faction.type;

        faction.type = faction.members.length >= CONFIG.factions.factionMinimum
            ? "Facção"
            : "Grupo";

        if (previousType !== faction.type && faction.type === "Facção") {
            simulation.addEvent(
                `⚔️ O grupo ${faction.name} cresceu e se tornou uma facção!`
            );
        }
    }
}

export function getGroupCenter(members) {
    let x = 0;
    let y = 0;

    for (const person of members) {
        x += person.x;
        y += person.y;
    }

    return {
        x: x / members.length,
        y: y / members.length
    };
}

export function createFaction(simulation, members) {
    const names = CONFIG.factions.names;
    const colors = CONFIG.factions.colors;

    const name = names[
        Math.floor(Math.random() * names.length)
    ];

    const color = colors[
        (simulation.nextFactionId - 1) % colors.length
    ];

    const faction = {
        id: simulation.nextFactionId++,
        name: `${name} ${simulation.nextFactionId - 1}`,
        color,
        type: members.length >= CONFIG.factions.factionMinimum
            ? "Facção"
            : "Grupo",
        members: members.map(person => person.id),
        createdYear: simulation.year
    };

    for (const person of members) {
        person.factionId = faction.id;
    }

    simulation.factions.push(faction);

    if (faction.type === "Facção") {
        simulation.addEvent(
            `🏳️ Uma nova facção surgiu: ${faction.name}, com ${members.length} integrantes!`
        );
    } else {
        simulation.addEvent(
            `🤝 Um novo grupo surgiu: ${faction.name}, com ${members.length} integrantes.`
        );
    }
}
