
import { WORLD_SIZES } from "./data.js";

export function generateFinalReport(simulation) {
    const map = WORLD_SIZES.find(
        item => item.id === simulation.settings.mapSize
    ) || WORLD_SIZES[0];

    const difficultyNames = {
        easy: "Fácil",
        normal: "Normal",
        hard: "Difícil"
    };

    const reproductionNames = {
        low: "Baixa",
        normal: "Normal",
        high: "Alta"
    };

    const resourceNames = {
        scarce: "Escassos",
        normal: "Normais",
        abundant: "Abundantes"
    };

    const genderNames = {
        balanced: "Equilibrada",
        moreWomen: "Mais mulheres",
        moreMen: "Mais homens"
    };

    const livingIds = new Set(
        simulation.population.map(person => person.id)
    );

    const activeOrganizations = simulation.factions
        .map(faction => ({
            ...faction,
            members: faction.members.filter(id => livingIds.has(id))
        }))
        .filter(faction => faction.members.length > 0);

    const activeGroups = activeOrganizations.filter(
        faction => faction.type === "Grupo"
    );

    const activeFactions = activeOrganizations.filter(
        faction => faction.type === "Facção"
    );

    const organizationLines = activeOrganizations.length > 0
        ? activeOrganizations.map(faction =>
            `- ${faction.name} | ${faction.type} | ${faction.members.length} integrante(s) | Criada no ano ${faction.createdYear}`
        )
        : ["Nenhum grupo ou facção permaneceu ativo no final."];

    const populationChange =
        simulation.population.length - simulation.initialPopulationCount;

    const foodStats = simulation.foodStats || {};

    const professionTicks = foodStats.professionTicks || {};

    const carriedFood = simulation.population.reduce(
        (total, person) =>
            total + (person.alive ? person.inventory.food : 0),
        0
    );

    const totalFoodCollectedFromBushes =
        foodStats.totalFoodCollectedFromBushes ?? 0;

    const totalFoodProducedByFarms =
        foodStats.totalFoodProducedByFarms ?? 0;

    const totalFoodConsumed =
        foodStats.totalFoodConsumed ?? 0;

    const totalFoodWithdrawnFromStorage =
        foodStats.totalFoodWithdrawnFromStorage ?? 0;

    const totalFoodDeposited =
        foodStats.totalFoodDeposited ?? 0;

    const totalFoodProduced =
        totalFoodCollectedFromBushes + totalFoodProducedByFarms;

    const foodProductionBalance =
        totalFoodProduced - totalFoodConsumed;

    const hungerEpisodes =
        foodStats.hungerEpisodes ?? 0;

    const hungerPersonTicks =
        foodStats.hungerPersonTicks ?? 0;

    const criticalHungerPersonTicks =
        foodStats.criticalHungerPersonTicks ?? 0;

    const foodCrisisTicks =
        foodStats.foodCrisisTicks ?? 0;

    const firstFoodCrisisYear =
        foodStats.firstFoodCrisisYear;

    const firstFoodCrisisPopulation =
        foodStats.firstFoodCrisisPopulation;

    const firstFoodCrisisTick =
        foodStats.firstFoodCrisisTick;

    const firstFoodCrisisDescription =
        firstFoodCrisisYear === null || firstFoodCrisisYear === undefined
            ? "Nenhuma crise alimentar registrada."
            : `Ano ${firstFoodCrisisYear}, com ${firstFoodCrisisPopulation} habitante(s), no tick ${firstFoodCrisisTick}.`;

    return [
        "========== RELATÓRIO FINAL DA CIVILIZAÇÃO ==========",
        "",
        "RESULTADO",
        `Ano em que terminou: ${simulation.year}`,
        `Motivo do encerramento: ${simulation.endMessage || "Não informado"}`,
        "",
        "CONFIGURAÇÕES INICIAIS",
        `Tamanho do mapa: ${map.label} (${simulation.width} x ${simulation.height})`,
        `População inicial: ${simulation.initialPopulationCount}`,
        `Limite populacional: ${simulation.settings.maximumPopulation}`,
        `Proporção de gênero: ${genderNames[simulation.settings.genderRatio] || simulation.settings.genderRatio}`,
        `Dificuldade: ${difficultyNames[simulation.settings.difficulty] || simulation.settings.difficulty}`,
        `Reprodução: ${reproductionNames[simulation.settings.reproduction] || simulation.settings.reproduction}`,
        `Recursos: ${resourceNames[simulation.settings.resources] || simulation.settings.resources}`,
        `Fontes de água: ${simulation.settings.waterSources}`,
        "",
        "POPULAÇÃO",
        `População final: ${simulation.population.length}`,
        `População máxima alcançada: ${simulation.maximumPopulation}`,
        `Variação em relação ao início: ${populationChange >= 0 ? "+" : ""}${populationChange}`,
        `Nascimentos: ${simulation.totalBirths}`,
        `Mortes: ${simulation.totalDeaths}`,
        "",
        "CAUSAS DAS MORTES",
        `Velhice: ${simulation.deathCauses.oldAge}`,
        `Fome: ${simulation.deathCauses.hunger}`,
        `Sede/desidratação: ${simulation.deathCauses.thirst}`,
        `Exaustão: ${simulation.deathCauses.exhaustion}`,
        `Outros problemas de saúde: ${simulation.deathCauses.health}`,
        "",
        "GRUPOS E FACÇÕES",
        `Grupos criados: ${simulation.totalGroupsCreated}`,
        `Facções criadas diretamente: ${simulation.totalFactionsCreated}`,
        `Grupos que se tornaram facções: ${simulation.groupsPromotedToFaction}`,
        `Grupos ativos no final: ${activeGroups.length}`,
        `Facções ativas no final: ${activeFactions.length}`,
        ...organizationLines,
        "",
        "DIAGNÓSTICO ECONÔMICO E ALIMENTAR",
        `Alimentos coletados nos arbustos: ${totalFoodCollectedFromBushes}`,
        `Alimentos produzidos pela agricultura: ${totalFoodProducedByFarms}`,
        `Total de alimentos produzidos: ${totalFoodProduced}`,
        `Alimentos consumidos pelos habitantes: ${totalFoodConsumed}`,
        `Saldo de produção menos consumo: ${foodProductionBalance >= 0 ? "+" : ""}${foodProductionBalance}`,
        `Alimentos retirados do estoque comunitário: ${totalFoodWithdrawnFromStorage}`,
        `Alimentos entregues ao estoque comunitário: ${totalFoodDeposited}`,
        `Alimentos carregados pelos habitantes no final: ${carriedFood}`,
        `Episódios de fome iniciados: ${hungerEpisodes}`,
        `Tempo acumulado em situação de fome (habitante/ticks): ${hungerPersonTicks}`,
        `Tempo acumulado em fome crítica (habitante/ticks): ${criticalHungerPersonTicks}`,
        `Ticks em situação de crise alimentar: ${foodCrisisTicks}`,
        `Primeira crise alimentar: ${firstFoodCrisisDescription}`,
        "",
        "TRABALHO REALIZADO POR PROFISSÃO",
        `Agricultor (habitante/ticks): ${professionTicks.farmer ?? 0}`,
        `Coletor de alimentos (habitante/ticks): ${professionTicks.foodCollector ?? 0}`,
        `Lenhador (habitante/ticks): ${professionTicks.lumberjack ?? 0}`,
        `Minerador (habitante/ticks): ${professionTicks.miner ?? 0}`,
        `Sem profissão definida (habitante/ticks): ${professionTicks.unassigned ?? 0}`,
        "",
        "RECURSOS E CONSTRUÇÕES NO FINAL",
        `Comida armazenada: ${Math.floor(simulation.food)}`,
        `Capacidade de armazenamento: ${simulation.getFoodCapacity()}`,
        `Armazéns construídos: ${simulation.warehouses.length}`,
        `Árvores frutíferas plantadas: ${simulation.totalFruitTreesPlanted}`,
        `Árvores frutíferas existentes: ${simulation.fruitPlants.filter(item => item.alive).length}`,
        `Colheitas realizadas: ${simulation.totalFruitHarvested}`,
        `Agricultores no final: ${simulation.population.filter(person => person.profession === "Agricultor").length}`,
        `Madeira armazenada: ${Math.floor(simulation.wood)}`,
        `Pedra armazenada: ${Math.floor(simulation.stone)}`,
        `Casas construídas: ${simulation.houses.length}`,
        `Árvores existentes: ${simulation.trees.filter(item => item.alive).length}`,
        `Arbustos existentes: ${simulation.bushes.filter(item => item.alive).length}`,
        `Rochas existentes: ${simulation.stones.filter(item => item.alive).length}`,
        "",
        "===================================================="
    ].join("\n");
}
