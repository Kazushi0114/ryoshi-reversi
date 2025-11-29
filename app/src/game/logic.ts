import type { AggregatedCell, Board, Disc, Player, World } from "./types";

const BOARD_SIZE = 7;
const CENTRAL_INDICES = [2, 3, 4];
const DIRECTIONS: Array<[number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

interface Coordinate {
  row: number;
  col: number;
}

const CENTRAL_COORDS: Coordinate[] = CENTRAL_INDICES.flatMap((row) =>
  CENTRAL_INDICES.map((col) => ({ row, col }))
);

const playerToDisc = (player: Player): Disc => (player === "BLACK" ? "B" : "W");

const opponentOf = (player: Player): Player => (player === "BLACK" ? "WHITE" : "BLACK");

const inBounds = (row: number, col: number): boolean =>
  row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;

export const cloneBoard = (board: Board): Board => board.map((row) => [...row]);

const initialEmptyBoard = (): Board =>
  Array.from({ length: BOARD_SIZE }, () => Array<Disc | null>(BOARD_SIZE).fill(null));

export const generateInitialWorlds = (): World[] => {
  const totalWorlds = 1 << CENTRAL_COORDS.length;
  const result: World[] = [];
  for (let mask = 0; mask < totalWorlds; mask += 1) {
    const board = initialEmptyBoard();
    CENTRAL_COORDS.forEach(({ row, col }, index) => {
      const disc: Disc = (mask & (1 << index)) !== 0 ? "B" : "W";
      board[row][col] = disc;
    });
    result.push({ id: mask, board });
  }
  return result;
};

const collectFlips = (
  board: Board,
  row: number,
  col: number,
  player: Player
): Coordinate[] => {
  if (board[row][col] !== null) {
    return [];
  }
  const flips: Coordinate[] = [];
  const playerDisc = playerToDisc(player);
  const opponentDisc = playerToDisc(opponentOf(player));
  DIRECTIONS.forEach(([dr, dc]) => {
    const path: Coordinate[] = [];
    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c) && board[r][c] === opponentDisc) {
      path.push({ row: r, col: c });
      r += dr;
      c += dc;
    }
    if (!inBounds(r, c)) {
      return;
    }
    if (path.length > 0 && board[r][c] === playerDisc) {
      flips.push(...path);
    }
  });
  return flips;
};

export const applyMoveToWorld = (
  world: World,
  row: number,
  col: number,
  player: Player
): Board | null => {
  const flips = collectFlips(world.board, row, col, player);
  if (flips.length === 0) {
    return null;
  }
  const newBoard = cloneBoard(world.board);
  const disc = playerToDisc(player);
  newBoard[row][col] = disc;
  flips.forEach(({ row: r, col: c }) => {
    newBoard[r][c] = disc;
  });
  return newBoard;
};

export const legalMovesForWorld = (world: World, player: Player): Coordinate[] => {
  const moves: Coordinate[] = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if (collectFlips(world.board, row, col, player).length > 0) {
        moves.push({ row, col });
      }
    }
  }
  return moves;
};

export const legalMovesAcrossWorlds = (worlds: World[], player: Player): Set<string> => {
  const set = new Set<string>();
  worlds.forEach((world) => {
    legalMovesForWorld(world, player).forEach(({ row, col }) => {
      set.add(`${row}-${col}`);
    });
  });
  return set;
};

export const applyMoveAcrossWorlds = (
  worlds: World[],
  row: number,
  col: number,
  player: Player
): World[] => {
  const updated: World[] = [];
  worlds.forEach((world) => {
    const board = applyMoveToWorld(world, row, col, player);
    if (board) {
      updated.push({ id: world.id, board });
    }
  });
  return updated;
};

export const applyPassAcrossWorlds = (worlds: World[], player: Player): World[] => {
  return worlds.filter((world) => legalMovesForWorld(world, player).length === 0);
};

export const hasAnyLegalMove = (worlds: World[], player: Player): boolean =>
  worlds.some((world) => legalMovesForWorld(world, player).length > 0);

export const aggregateBoard = (worlds: World[]): AggregatedCell[][] => {
  const cells: AggregatedCell[][] = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    const rowCells: AggregatedCell[] = [];
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if (worlds.length === 0) {
        rowCells.push({ kind: "empty" });
        continue;
      }
      const first = worlds[0].board[row][col];
      if (first === null) {
        rowCells.push({ kind: "empty" });
        continue;
      }
      const allSame = worlds.every((world) => world.board[row][col] === first);
      if (allSame) {
        rowCells.push({ kind: first === "B" ? "black" : "white" });
      } else {
        rowCells.push({ kind: "uncertain" });
      }
    }
    cells.push(rowCells);
  }
  return cells;
};

export interface ConfirmedCounts {
  black: number;
  white: number;
  uncertain: number;
}

export const countConfirmedDiscs = (aggregate: AggregatedCell[][]): ConfirmedCounts => {
  let black = 0;
  let white = 0;
  let uncertain = 0;
  aggregate.forEach((row) => {
    row.forEach((cell) => {
      if (cell.kind === "black") {
        black += 1;
      } else if (cell.kind === "white") {
        white += 1;
      } else if (cell.kind === "uncertain") {
        uncertain += 1;
      }
    });
  });
  return { black, white, uncertain };
};

export const countCentralConfirmed = (aggregate: AggregatedCell[][]): ConfirmedCounts => {
  let black = 0;
  let white = 0;
  let uncertain = 0;
  CENTRAL_COORDS.forEach(({ row, col }) => {
    const cell = aggregate[row][col];
    if (cell.kind === "black") {
      black += 1;
    } else if (cell.kind === "white") {
      white += 1;
    } else if (cell.kind === "uncertain") {
      uncertain += 1;
    }
  });
  return { black, white, uncertain };
};

export interface WorldDiscCounts {
  black: number;
  white: number;
}

export const countDiscsInWorld = (world: World): WorldDiscCounts => {
  let black = 0;
  let white = 0;
  world.board.forEach((row) => {
    row.forEach((cell) => {
      if (cell === "B") {
        black += 1;
      } else if (cell === "W") {
        white += 1;
      }
    });
  });
  return { black, white };
};

export interface WorldModeTallies {
  blackWins: number;
  whiteWins: number;
  draws: number;
}

export const tallyWorldResults = (worlds: World[]): WorldModeTallies => {
  const tallies: WorldModeTallies = { blackWins: 0, whiteWins: 0, draws: 0 };
  worlds.forEach((world) => {
    const counts = countDiscsInWorld(world);
    if (counts.black > counts.white) {
      tallies.blackWins += 1;
    } else if (counts.white > counts.black) {
      tallies.whiteWins += 1;
    } else {
      tallies.draws += 1;
    }
  });
  return tallies;
};

export { BOARD_SIZE, CENTRAL_COORDS, opponentOf };
