// The name in the browser tab. The game comes first, because a tab cuts off the end.
export const NAME = 'Party games';
export function showTitle(game) { document.title = game ? `${game.menu[0].name} · ${NAME}` : NAME; }
