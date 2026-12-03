import { CONFIG } from "./data.js";

import {
    tryBirths as tryBirthsByCouples
} from "./simulation-relationships.js";

import {
    initializeFactionEconomy,
    returnFactionEconomyToCommunity
} from "./simulation-economy.js";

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

    const woodScarcity = simulation.getResourceScarcityMultiplier("wood");
    const stoneScarcity = simulation.getResourceScarcityMultiplier("stone");

    const treeTarget =
        CONFIG.world.initialTrees *
        multiplier *
        resourceScale *
        woodScarcity;

    const bushTarget =
        CONFIG.world.initialBushes *
        multiplier *
        resourceScale;

    const stoneTarget =
        CONFIG.world.initialStones *
        multiplier *
        resourceScale *
        stoneScarcity;

    // Árvores.
    if (treeCount < treeTarget * 0.75) {
        const amount = Math.max(
            1,
            Math.round(3 * resourceScale * woodScarcity)
        );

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
        const amount = Math.max(
            1,
            Math.round(2 * resourceScale * stoneScarcity)
        );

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
    tryBirthsByCouples(simulation);
}

// -----------------------------------------------------
// CONTROLE DO LIMITE DE FACÇÕES
// -----------------------------------------------------

function getActiveFactionCount(simulation) {
    return simulation.factions.filter(
        faction => faction.type === "Facção"
    ).length;
}

function canCreateFaction(simulation) {
    return getActiveFactionCount(simulation) <
        simulation.settings.maximumFactions;
}

// -----------------------------------------------------
// GRUPOS E FACÇÕES
// -----------------------------------------------------

export function updateFactions(simulation) {
    const livingIds = new Set(
        simulation.population
            .filter(person => person.alive)
            .map(person => person.id)
    );

    for (const faction of simulation.factions) {
        faction.members = faction.members.filter(id =>
            livingIds.has(id)
        );
    }

    // Organizações com menos de dois integrantes deixam de existir.
    simulation.factions = simulation.factions.filter(faction => {
        if (faction.members.length >= 2) return true;

        returnFactionEconomyToCommunity(simulation, faction);

        for (const person of simulation.population) {
            if (person.factionId === faction.id) {
                person.factionId = null;
            }
        }

        simulation.addEvent(
            `🏕️ A organização ${faction.name} deixou de existir. Seus recursos e armazéns voltaram à comunidade.`
        );

        return false;
    });

    // Habitantes próximos podem entrar em organizações existentes.
    for (const faction of simulation.factions) {
        const members = simulation.population.filter(person =>
            faction.members.includes(person.id)
        );

        if (members.length === 0) continue;

        const center = simulation.getGroupCenter(members);

        for (const person of simulation.population) {
            if (!person.alive || person.factionId !== null) continue;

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

    // Procura habitantes sem organização.
    const unaffiliated = simulation.population.filter(
        person => person.alive && person.factionId === null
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

    // Atualiza o tipo das organizações.
    for (const faction of simulation.factions) {
        if (typeof faction.createdAsGroup !== "boolean") {
            faction.createdAsGroup = faction.type === "Grupo";
        }

        if (typeof faction.promotionCounted !== "boolean") {
            faction.promotionCounted = false;
        }

        const hasMinimumMembers =
            faction.members.length >= CONFIG.factions.factionMinimum;

        if (
            faction.type !== "Facção" &&
            hasMinimumMembers &&
            canCreateFaction(simulation)
        ) {
            faction.type = "Facção";

            initializeFactionEconomy(simulation, faction);

            if (
                faction.createdAsGroup &&
                !faction.promotionCounted
            ) {
                faction.promotionCounted = true;
                simulation.groupsPromotedToFaction++;

                simulation.addEvent(
                    `⚔️ O grupo ${faction.name} cresceu e se tornou uma facção!`
                );
            }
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

    const canBecomeFaction = canCreateFaction(simulation);

    const createdAsGroup =
        members.length < CONFIG.factions.factionMinimum ||
        !canBecomeFaction;

    const faction = {
        id: simulation.nextFactionId++,
        name: `${name} ${simulation.nextFactionId - 1}`,
        color,

        type: createdAsGroup ? "Grupo" : "Facção",

        createdAsGroup,
        promotionCounted: false,

        members: members.map(person => person.id),
        createdYear: simulation.year,

        economy: {
            food: 0,
            wood: 0,
            stone: 0,
            initialized: false
        }
    };

    for (const person of members) {
        person.factionId = faction.id;
    }

    simulation.factions.push(faction);

    initializeFactionEconomy(simulation, faction);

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

        if (
            members.length >= CONFIG.factions.factionMinimum &&
            !canBecomeFaction
        ) {
            simulation.addEvent(
                `🔒 ${faction.name} continuará como grupo porque o limite de ${simulation.settings.maximumFactions} facções já foi atingido.`
            );
        }
    }
}