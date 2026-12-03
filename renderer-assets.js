
const ASSET_BASE =
    "./assets/tilesets/StarterVillage/16x16/";

const SPRITE_PATHS = {
    ground: `${ASSET_BASE}tilesets/ground_tileset.png`,

    treeOak: `${ASSET_BASE}nature/tree_oak.png`,
    treeOakSmall: `${ASSET_BASE}nature/tree_oak_small.png`,
    treePine: `${ASSET_BASE}nature/tree_pine.png`,
    treeApple: `${ASSET_BASE}nature/tree_apple.png`,
    treeAutumn: `${ASSET_BASE}nature/tree_round_autumn.png`,

    bushGreen: `${ASSET_BASE}nature/bush_green.png`,
    bushBerries: `${ASSET_BASE}nature/bush_berries.png`,
    bushFlowers: `${ASSET_BASE}nature/bush_flowers_yellow.png`,

    rockLarge: `${ASSET_BASE}nature/rock_large.png`,
    rockMedium: `${ASSET_BASE}nature/rock_medium.png`,
    rockSmall: `${ASSET_BASE}nature/rock_small.png`,
    rockMossy: `${ASSET_BASE}nature/rock_mossy.png`,

    stump: `${ASSET_BASE}nature/stump.png`
};

const loadedSprites = {};

function loadImage(name, path) {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => {
            loadedSprites[name] = image;
            resolve(image);
        };

        image.onerror = () => {
            console.warn(`Não foi possível carregar o asset: ${path}`);
            reject(new Error(`Falha ao carregar ${path}`));
        };

        image.src = path;
    });
}

// Inicia o carregamento de todos os desenhos.
export const assetsReady = Promise.allSettled(
    Object.entries(SPRITE_PATHS).map(([name, path]) =>
        loadImage(name, path)
    )
);

// Retorna uma imagem somente quando ela estiver pronta.
export function getSprite(name) {
    const image = loadedSprites[name];

    if (!image || !image.complete || !image.naturalWidth) {
        return null;
    }

    return image;
}
