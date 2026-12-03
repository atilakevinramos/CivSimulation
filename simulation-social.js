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
            simulation.deathCauses.oldAge++;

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

// -----------------------------------------------------
// REAPARECIMENTO DOS RECURSOS
// -----------------------------------------------------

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

    // Árvores.
    if (treeCount < treeTarget * 0.75) {
        const amount = Math.max(1, Math.round(3 * resourceScale));

        for (let i = 0; i < amount; i++) {
            const position = simulation.findAvailablePosition(
                1,
                simulation.width - 1,
                1,
                simulation.height - 1,
                0.55
            );

            if (!position) break;

            simulation.trees.push({
                x: position.x,
                y: position.y,
                amount: 3,
                alive: true
            });
        }
    }

    // Arbustos.
    if (bushCount < bushTarget * 0.75) {
        const amount = Math.max(1, Math.round(4 * resourceScale));

        for (let i = 0; i < amount; i++) {
            const position = simulation.findAvailablePosition(
                1,
                simulation.width - 1,
                1,
                simulation.height - 1,
                0.30
            );

            if (!position) break;

            simulation.bushes.push({
                x: position.x,
                y: position.y,
                amount: 3,
                alive: true
            });
        }
    }

    // Pedras.
    if (stoneCount < stoneTarget * 0.75) {
        const amount = Math.max(1, Math.round(2 * resourceScale));

        for (let i = 0; i < amount; i++) {
            const position = simulation.findAvailablePosition(
                1,
                simulation.width - 1,
                1,
                simulation.height - 1,
                0.35
            );

            if (!position) break;

            simulation.stones.push({
                x: position.x,
                y: position.y,
                amount: 3,
                alive: true
            });
        }
    }
}

// -----------------------------------------------------
// NASCIMENTO DE HABITANTES
// -----------------------------------------------------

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

        // Primeiro tenta encontrar espaço livre perto da mãe.
        let position = simulation.findAvailablePosition(
            mother.x - 1.2,
            mother.x + 1.2,
            mother.y - 1.2,
            mother.y + 1.2,
            0.20
        );

        // Se não encontrar, procura em outra região do mapa.
        if (!position) {
            position = simulation.findAvailablePosition(
                1,
                simulation.width - 1,
                1,
                simulation.height - 1,
                0.20
            );
        }

        // Se o mapa estiver sem espaço livre, não cria o bebê
        // em cima de um objeto ou dentro da água.
        if (!position) continue;

        const child = simulation.createPerson(
            position.x,
            position.y,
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

    for (const faction of simulation.factions) {
        faction.members = faction.members.filter(id => livingIds.has(id));
    }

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

    for (const faction of simulation.factions) {
        const previousType = faction.type;

        faction.type = faction.members.length >= CONFIG.factions.factionMinimum
            ? "Facção"
            : "Grupo";

        if (previousType !== faction.type && faction.type === "Facção") {
            simulation.groupsPromotedToFaction++;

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
        simulation.totalFactionsCreated++;

        simulation.addEvent(
            `🏳️ Uma nova facção surgiu: ${faction.name}, com ${members.length} integrantes!`
        );
    } else {
        simulation.totalGroupsCreated++;

        simulation.addEvent(
            `🤝 Um novo grupo surgiu: ${faction.name}, com ${members.length} integrantes.`
        );
    }
}