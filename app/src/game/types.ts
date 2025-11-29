export type Player = "BLACK" | "WHITE";

export type Disc = "B" | "W";

export type Cell = Disc | null;

export type Board = Cell[][];

export interface World {
  id: number;
  board: Board;
}

export interface AggregatedCellEmpty {
  kind: "empty";
}

export interface AggregatedCellSolid {
  kind: "black" | "white";
}

export interface AggregatedCellUncertain {
  kind: "uncertain";
}

export type AggregatedCell =
  | AggregatedCellEmpty
  | AggregatedCellSolid
  | AggregatedCellUncertain;

export type VictoryMode = "GLOBAL" | "CENTER" | "WORLD_COUNT";
