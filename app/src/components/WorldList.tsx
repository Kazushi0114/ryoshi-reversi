import { countDiscsInWorld } from "../game/logic";
import type { World } from "../game/types";

interface WorldListProps {
  worlds: World[];
}

const WorldList = ({ worlds }: WorldListProps) => {
  if (worlds.length === 0) {
    return (
      <div className="world-list">
        <p className="world-info">世界線は残っていません。</p>
      </div>
    );
  }

  return (
    <div className="world-list">
      {worlds.map((world) => {
        const counts = countDiscsInWorld(world);
        return (
          <div key={world.id} className="world-card">
            <div className="world-header">
              <span className="world-id">#{world.id.toString().padStart(3, "0")}</span>
              <span className="world-counts">⚫ {counts.black} / ⚪ {counts.white}</span>
            </div>
            <div className="world-mini-board">
              {world.board.map((row, rowIndex) => (
                <div key={rowIndex} className="mini-row">
                  {row.map((cell, colIndex) => {
                    const classNames = [
                      "mini-cell",
                      cell === "B" ? "mini-black" : "",
                      cell === "W" ? "mini-white" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return <span key={`${rowIndex}-${colIndex}`} className={classNames} />;
                  })}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default WorldList;
