
/*
 * ÍNDICE ESPACIAL DE RECURSOS
 *
 * Divide o mapa em células para evitar percorrer a lista inteira
 * de árvores, arbustos ou pedras em cada busca.
 *
 * O índice é criado sob demanda e reaproveitado. Recursos novos
 * adicionados com push() entram no índice automaticamente.
 * Recursos esgotados continuam no índice, mas são ignorados
 * pela verificação alive/amount durante a busca.
 */

const CELL_SIZE = 8;
const indexes = new WeakMap();

function getCellKey(cellX, cellY) {
    return `${cellX},${cellY}`;
}

function addResourceToIndex(index, resource, position) {
    const cellX = Math.floor(resource.x / CELL_SIZE);
    const cellY = Math.floor(resource.y / CELL_SIZE);
    const key = getCellKey(cellX, cellY);

    let bucket = index.buckets.get(key);

    if (!bucket) {
        bucket = [];
        index.buckets.set(key, bucket);
    }

    bucket.push({
        resource,
        position
    });
}

function buildIndex(resources) {
    const index = {
        buckets: new Map(),
        indexedLength: 0
    };

    for (let i = 0; i < resources.length; i++) {
        addResourceToIndex(index, resources[i], i);
    }

    index.indexedLength = resources.length;
    indexes.set(resources, index);

    return index;
}

function getIndex(resources) {
    let index = indexes.get(resources);

    // A lista foi recriada ou teve elementos removidos.
    if (!index || resources.length < index.indexedLength) {
        return buildIndex(resources);
    }

    // Recursos regenerados são adicionados ao fim das listas.
    // Incluímos somente os elementos novos, sem reconstruir tudo.
    if (resources.length > index.indexedLength) {
        for (let i = index.indexedLength; i < resources.length; i++) {
            addResourceToIndex(index, resources[i], i);
        }

        index.indexedLength = resources.length;
    }

    return index;
}

function inspectCell(index, cellX, cellY, best) {
    const bucket = index.buckets.get(getCellKey(cellX, cellY));

    if (!bucket) return;

    for (const entry of bucket) {
        const resource = entry.resource;

        if (!resource.alive || resource.amount <= 0) continue;

        const dx = best.x - resource.x;
        const dy = best.y - resource.y;
        const distanceSquared = dx * dx + dy * dy;

        if (
            distanceSquared < best.distanceSquared ||
            (
                distanceSquared === best.distanceSquared &&
                entry.position < best.position
            )
        ) {
            best.resource = resource;
            best.distanceSquared = distanceSquared;
            best.position = entry.position;
        }
    }
}

/*
 * Procura por anéis de células ao redor do habitante.
 * A busca só termina quando a distância até qualquer célula
 * ainda não examinada é maior que a distância do melhor recurso.
 * Assim, o resultado continua sendo exatamente o mais próximo.
 */
export function findNearestResource(
    resources,
    x,
    y,
    worldWidth,
    worldHeight
) {
    if (!resources || resources.length === 0) {
        return {
            resource: null,
            distanceSquared: Infinity
        };
    }

    const index = getIndex(resources);

    const centerCellX = Math.floor(x / CELL_SIZE);
    const centerCellY = Math.floor(y / CELL_SIZE);

    const best = {
        x,
        y,
        resource: null,
        distanceSquared: Infinity,
        position: Infinity
    };

    const maxRing = Math.max(
        Math.ceil(worldWidth / CELL_SIZE),
        Math.ceil(worldHeight / CELL_SIZE)
    ) + 2;

    for (let ring = 0; ring <= maxRing; ring++) {
        if (ring === 0) {
            inspectCell(index, centerCellX, centerCellY, best);
        } else {
            const minX = centerCellX - ring;
            const maxX = centerCellX + ring;
            const minY = centerCellY - ring;
            const maxY = centerCellY + ring;

            // Borda superior e inferior do anel.
            for (let cellX = minX; cellX <= maxX; cellX++) {
                inspectCell(index, cellX, minY, best);
                inspectCell(index, cellX, maxY, best);
            }

            // Laterais, sem repetir os quatro cantos.
            for (let cellY = minY + 1; cellY < maxY; cellY++) {
                inspectCell(index, minX, cellY, best);
                inspectCell(index, maxX, cellY, best);
            }
        }

        if (best.resource) {
            const leftBoundary = (centerCellX - ring) * CELL_SIZE;
            const rightBoundary = (centerCellX + ring + 1) * CELL_SIZE;
            const topBoundary = (centerCellY - ring) * CELL_SIZE;
            const bottomBoundary = (centerCellY + ring + 1) * CELL_SIZE;

            const distanceToUnsearchedArea = Math.min(
                x - leftBoundary,
                rightBoundary - x,
                y - topBoundary,
                bottomBoundary - y
            );

            // Usa < em vez de <= para também resolver empates
            // respeitando a ordem original da lista de recursos.
            if (
                best.distanceSquared <
                distanceToUnsearchedArea * distanceToUnsearchedArea
            ) {
                break;
            }
        }

        // Se o quadrado pesquisado já cobre todo o mundo, acabou.
        const coversWorld =
            (centerCellX - ring) * CELL_SIZE <= 0 &&
            (centerCellY - ring) * CELL_SIZE <= 0 &&
            (centerCellX + ring + 1) * CELL_SIZE >= worldWidth &&
            (centerCellY + ring + 1) * CELL_SIZE >= worldHeight;

        if (coversWorld) break;
    }

    return {
        resource: best.resource,
        distanceSquared: best.distanceSquared
    };
}
