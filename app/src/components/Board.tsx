import type { AggregatedCell } from "../game/types";

interface BoardProps {
  aggregate: AggregatedCell[][];
  highlights: Set<string>;
  onMove: (row: number, col: number) => void;
  interactive: boolean;
}

const Board = ({ aggregate, highlights, onMove, interactive }: BoardProps) => {
  return (
    <div className="board">
      {aggregate.map((row, rowIndex) => (
        <div key={rowIndex} className="board-row">
          {row.map((cell, colIndex) => {
            const key = `${rowIndex}-${colIndex}`;
            const isHighlight = highlights.has(key) && interactive;
            const classNames = [
              "board-cell",
              cell.kind === "black" ? "cell-black" : "",
              cell.kind === "white" ? "cell-white" : "",
              cell.kind === "uncertain" ? "cell-uncertain" : "",
              isHighlight ? "cell-highlight" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                type="button"
                key={key}
                className={classNames}
                onClick={() => onMove(rowIndex, colIndex)}
                disabled={!isHighlight}
              >
                {cell.kind === "black" && <span className="disc disc-black" />}
                {cell.kind === "white" && <span className="disc disc-white" />}
                {cell.kind === "uncertain" && (
                  <span className="disc disc-uncertain">?</span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export default Board;
