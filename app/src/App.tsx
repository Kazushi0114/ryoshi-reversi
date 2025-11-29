import { useMemo, useState } from "react";
import Board from "./components/Board";
import WorldList from "./components/WorldList";
import {
  aggregateBoard,
  applyMoveAcrossWorlds,
  applyPassAcrossWorlds,
  countCentralConfirmed,
  countConfirmedDiscs,
  generateInitialWorlds,
  legalMovesAcrossWorlds,
  opponentOf,
  tallyWorldResults,
} from "./game/logic";
import type { Player, VictoryMode, World } from "./game/types";
import "./App.css";

interface GameSnapshot {
  worlds: World[];
  currentPlayer: Player;
  consecutivePasses: number;
  lastAction: "MOVE" | "PASS" | null;
}

interface BranchInfo {
  originIndex: number;
  future: GameSnapshot[];
}

interface TimelineState {
  history: GameSnapshot[];
  index: number;
  branchInfo: BranchInfo | null;
}

const victoryModeLabels: Record<VictoryMode, string> = {
  GLOBAL: "全体確定",
  CENTER: "中央奪取",
  WORLD_COUNT: "多くの世界",
};

const createInitialSnapshot = (): GameSnapshot => {
  const initialWorlds = generateInitialWorlds();
  return {
    worlds: initialWorlds,
    currentPlayer: "BLACK",
    consecutivePasses: 0,
    lastAction: null,
  };
};

const createInitialTimeline = (): TimelineState => ({
  history: [createInitialSnapshot()],
  index: 0,
  branchInfo: null,
});

interface FinalResult {
  winner: Player | null;
  isDraw: boolean;
  detail: string;
}

function App() {
  const [timeline, setTimeline] = useState<TimelineState>(() => createInitialTimeline());
  const [mode, setMode] = useState<VictoryMode>("GLOBAL");
  const [showWorlds, setShowWorlds] = useState(false);

  const currentSnapshot = timeline.history[timeline.index];
  const aggregate = useMemo(
    () => aggregateBoard(currentSnapshot.worlds),
    [currentSnapshot.worlds]
  );
  const confirmedCounts = useMemo(
    () => countConfirmedDiscs(aggregate),
    [aggregate]
  );
  const centralCounts = useMemo(
    () => countCentralConfirmed(aggregate),
    [aggregate]
  );
  const worldTallies = useMemo(
    () => tallyWorldResults(currentSnapshot.worlds),
    [currentSnapshot.worlds]
  );
  const legalMoves = useMemo(
    () => legalMovesAcrossWorlds(currentSnapshot.worlds, currentSnapshot.currentPlayer),
    [currentSnapshot.worlds, currentSnapshot.currentPlayer]
  );
  const passCandidates = useMemo(
    () => applyPassAcrossWorlds(currentSnapshot.worlds, currentSnapshot.currentPlayer),
    [currentSnapshot.worlds, currentSnapshot.currentPlayer]
  );

  const gameOver = currentSnapshot.consecutivePasses >= 2 || currentSnapshot.worlds.length === 0;
  const hasMove = legalMoves.size > 0;
  const mustPass = !gameOver && !hasMove;
  const passEnabled = !gameOver && passCandidates.length > 0;

  const finalResult = useMemo<FinalResult | null>(() => {
    if (!gameOver) {
      return null;
    }
    if (mode === "GLOBAL") {
      if (confirmedCounts.black > confirmedCounts.white) {
        return {
          winner: "BLACK",
          isDraw: false,
          detail: `確定石 ⚫ ${confirmedCounts.black} 対 ⚪ ${confirmedCounts.white}`,
        };
      }
      if (confirmedCounts.white > confirmedCounts.black) {
        return {
          winner: "WHITE",
          isDraw: false,
          detail: `確定石 ⚪ ${confirmedCounts.white} 対 ⚫ ${confirmedCounts.black}`,
        };
      }
      return { winner: null, isDraw: true, detail: "確定石は同数です" };
    }
    if (mode === "CENTER") {
      if (centralCounts.black > centralCounts.white) {
        return {
          winner: "BLACK",
          isDraw: false,
          detail: `中央3x3 ⚫ ${centralCounts.black} 対 ⚪ ${centralCounts.white}`,
        };
      }
      if (centralCounts.white > centralCounts.black) {
        return {
          winner: "WHITE",
          isDraw: false,
          detail: `中央3x3 ⚪ ${centralCounts.white} 対 ⚫ ${centralCounts.black}`,
        };
      }
      return { winner: null, isDraw: true, detail: "中央3x3は同数です" };
    }
    if (worldTallies.blackWins > worldTallies.whiteWins) {
      return {
        winner: "BLACK",
        isDraw: false,
        detail: `世界線勝利 ⚫ ${worldTallies.blackWins} 対 ⚪ ${worldTallies.whiteWins}`,
      };
    }
    if (worldTallies.whiteWins > worldTallies.blackWins) {
      return {
        winner: "WHITE",
        isDraw: false,
        detail: `世界線勝利 ⚪ ${worldTallies.whiteWins} 対 ⚫ ${worldTallies.blackWins}`,
      };
    }
    return {
      winner: null,
      isDraw: true,
      detail: `世界線勝利は同数 (引き分け ${worldTallies.draws})`,
    };
  }, [gameOver, mode, confirmedCounts, centralCounts, worldTallies]);

  const pushSnapshot = (snapshot: GameSnapshot) => {
    setTimeline((prev) => {
      const isBranching = prev.index < prev.history.length - 1;
      const baseHistory = isBranching
        ? prev.history.slice(0, prev.index + 1)
        : [...prev.history];
      const branchInfo = isBranching
        ? prev.branchInfo ?? {
            originIndex: prev.index,
            future: prev.history.slice(prev.index + 1),
          }
        : prev.branchInfo;
      const newHistory = [...baseHistory, snapshot];
      return {
        history: newHistory,
        index: newHistory.length - 1,
        branchInfo,
      };
    });
  };

  const handleMove = (row: number, col: number) => {
    if (gameOver || !legalMoves.has(`${row}-${col}`)) {
      return;
    }
    const current = timeline.history[timeline.index];
    const updatedWorlds = applyMoveAcrossWorlds(current.worlds, row, col, current.currentPlayer);
    if (updatedWorlds.length === 0) {
      return;
    }
    const snapshot: GameSnapshot = {
      worlds: updatedWorlds,
      currentPlayer: opponentOf(current.currentPlayer),
      consecutivePasses: 0,
      lastAction: "MOVE",
    };
    pushSnapshot(snapshot);
  };

  const handlePass = () => {
    if (!passEnabled) {
      return;
    }
    const current = timeline.history[timeline.index];
    const remainingWorlds = applyPassAcrossWorlds(current.worlds, current.currentPlayer);
    if (remainingWorlds.length === 0) {
      return;
    }
    const snapshot: GameSnapshot = {
      worlds: remainingWorlds,
      currentPlayer: opponentOf(current.currentPlayer),
      consecutivePasses: current.consecutivePasses + 1,
      lastAction: "PASS",
    };
    pushSnapshot(snapshot);
  };

  const handleUndo = () => {
    setTimeline((prev) => {
      if (prev.index === 0) {
        return prev;
      }
      return { ...prev, index: prev.index - 1 };
    });
  };

  const handleRedo = () => {
    setTimeline((prev) => {
      if (prev.index >= prev.history.length - 1) {
        return prev;
      }
      return { ...prev, index: prev.index + 1 };
    });
  };

  const handleRevertBranch = () => {
    setTimeline((prev) => {
      if (!prev.branchInfo) {
        return prev;
      }
      const { originIndex, future } = prev.branchInfo;
      const restoredHistory = [...prev.history.slice(0, originIndex + 1), ...future];
      return {
        history: restoredHistory,
        index: originIndex,
        branchInfo: null,
      };
    });
  };

  const handleReset = () => {
    setTimeline(createInitialTimeline());
    setShowWorlds(false);
  };

  const winnerLabel = (player: Player | null) => {
    if (player === "BLACK") {
      return "黒の勝ち";
    }
    if (player === "WHITE") {
      return "白の勝ち";
    }
    return "引き分け";
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>量子リバーシ</h1>
        <div className="header-controls">
          <button type="button" onClick={handleReset} className="secondary-button">
            新しく始める
          </button>
          <label className="mode-select">
            勝敗モード
            <select
              value={mode}
              onChange={(event) => setMode(event.target.value as VictoryMode)}
            >
              {Object.entries(victoryModeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>
      <main className="layout">
        <section className="board-section">
          <div className="board-wrapper">
            <Board
              aggregate={aggregate}
              highlights={legalMoves}
              onMove={handleMove}
              interactive={!gameOver}
            />
          </div>
          <div className="board-controls">
            <button type="button" onClick={handleUndo} disabled={timeline.index === 0}>
              1手戻る
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={timeline.index >= timeline.history.length - 1}
            >
              1手進む
            </button>
            <button type="button" onClick={handlePass} disabled={!passEnabled}>
              パス
            </button>
            <button
              type="button"
              onClick={handleRevertBranch}
              className="secondary-button"
              disabled={!timeline.branchInfo}
            >
              元の状態に戻る
            </button>
          </div>
          {mustPass && !gameOver && (
            <p className="status-message">合法手がないためパスが必要です。</p>
          )}
          {gameOver && finalResult && (
            <div className="status-message game-over">
              <p>{winnerLabel(finalResult.winner)}</p>
              <p>{finalResult.detail}</p>
            </div>
          )}
        </section>
        <aside className="sidebar">
          <dl className="stat-list">
            <div>
              <dt>手番</dt>
              <dd>
                {currentSnapshot.currentPlayer === "BLACK" ? "⚫ 黒" : "⚪ 白"}
              </dd>
            </div>
            <div>
              <dt>残り世界線</dt>
              <dd>{currentSnapshot.worlds.length}</dd>
            </div>
            <div>
              <dt>確定石</dt>
              <dd>
                ⚫ {confirmedCounts.black} / ⚪ {confirmedCounts.white} / ? {confirmedCounts.uncertain}
              </dd>
            </div>
            <div>
              <dt>中央3x3</dt>
              <dd>
                ⚫ {centralCounts.black} / ⚪ {centralCounts.white} / ? {centralCounts.uncertain}
              </dd>
            </div>
            <div>
              <dt>世界線勝利</dt>
              <dd>
                ⚫ {worldTallies.blackWins} / ⚪ {worldTallies.whiteWins} / 引き分け {worldTallies.draws}
              </dd>
            </div>
            <div>
              <dt>連続パス</dt>
              <dd>{currentSnapshot.consecutivePasses}</dd>
            </div>
          </dl>
          <button
            type="button"
            className="world-toggle"
            onClick={() => setShowWorlds((prev) => !prev)}
          >
            {showWorlds ? "世界線を隠す" : "世界線を表示"}
          </button>
          {showWorlds && <WorldList worlds={currentSnapshot.worlds} />}
        </aside>
      </main>
    </div>
  );
}

export default App;
