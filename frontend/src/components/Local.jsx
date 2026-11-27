
import React, { useEffect, useState } from "react";
import "./local.css";

const STORAGE_KEY = "local-cricket-match-v2";

const createInnings = (battingTeam, bowlingTeam) => ({
  battingTeam,
  bowlingTeam,
  runs: 0,
  wickets: 0,
  balls: 0,
  extras: 0,
  batters: {},
  bowlers: {},
  history: [],
});

const createMatch = () => ({
  teamA: "Team Warriors",
  teamB: "Team Challengers",
  oversLimit: 10,
  activeInnings: 0,
  status: "in_progress",
  striker: "",
  nonStriker: "",
  bowler: "",
  innings: [
    createInnings("Team Warriors", "Team Challengers"),
    createInnings("Team Challengers", "Team Warriors"),
  ],
});

const emptyBatter = () => ({
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  out: false,
});

const emptyBowler = () => ({
  balls: 0,
  runs: 0,
  wickets: 0,
});

const clone = (value) => JSON.parse(JSON.stringify(value));

export default function Local() {
  const [match, setMatch] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : createMatch();
    } catch {
      return createMatch();
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(match));
  }, [match]);

  const current = match.innings[match.activeInnings];

  const target =
    match.activeInnings === 1
      ? match.innings[0].runs + 1
      : null;

  const overs = `${Math.floor(current.balls / 6)}.${current.balls % 6}`;

  const runRate = current.balls
    ? (current.runs / (current.balls / 6)).toFixed(2)
    : "0.00";

  const inningsOver =
    current.wickets >= 10 ||
    current.balls >= match.oversLimit * 6 ||
    (match.activeInnings === 1 && current.runs >= target);

  const updateField = (field, value) => {
    setMatch((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const updateTeam = (field, value) => {
    setMatch((prev) => {
      const updated = clone(prev);
      updated[field] = value;

      if (field === "teamA") {
        updated.innings[0].battingTeam = value;
        updated.innings[1].bowlingTeam = value;
      } else {
        updated.innings[0].bowlingTeam = value;
        updated.innings[1].battingTeam = value;
      }

      return updated;
    });
  };

  
const changePlayer = (field, value) => {
  setMatch((prev) => {
    const updated = clone(prev);

    // Update player name
    updated[field] = value;

    return updated;
  });
};


  // Record one delivery
  const recordBall = (runs, type = "normal") => {
    if (match.status !== "in_progress" || inningsOver) return;

    if (!match.striker || !match.nonStriker || !match.bowler) {
      alert("Enter both batter names and the bowler name.");
      return;
    }

    setMatch((prev) => {
      const updated = clone(prev);
      const innings = updated.innings[updated.activeInnings];

      // Save previous innings state for Undo
      const snapshot = clone(innings);
      delete snapshot.history;

      const strikerName = updated.striker;
      const bowlerName = updated.bowler;

      const batter = innings.batters[strikerName] ||= emptyBatter();
      const bowler = innings.bowlers[bowlerName] ||= emptyBowler();

      const legalBall = type === "normal" || type === "wicket";
      const facedBall = type !== "wide";
      const wicket = type === "wicket";

      innings.runs += runs;
      innings.history.push(snapshot);

      if (type === "wide" || type === "no-ball") {
        innings.extras += 1;
        bowler.runs += 1;
      } else {
        bowler.runs += runs;
        batter.runs += runs;

        if (runs === 4) batter.fours += 1;
        if (runs === 6) batter.sixes += 1;
      }

      if (facedBall) batter.balls += 1;

      if (legalBall) {
        innings.balls += 1;
        bowler.balls += 1;
      }

      if (wicket) {
        innings.wickets += 1;
        batter.out = true;
        bowler.wickets += 1;
        updated.striker = "";
      }

      // Rotate strike after odd runs
      if (!wicket && runs % 2 === 1) {
        const temp = updated.striker;
        updated.striker = updated.nonStriker;
        updated.nonStriker = temp;
      }

      // Rotate strike at the end of an over
      if (
        legalBall &&
        innings.balls % 6 === 0 &&
        updated.striker
      ) {
        const temp = updated.striker;
        updated.striker = updated.nonStriker;
        updated.nonStriker = temp;
      }

      // Automatically finish the second innings
      const secondInningsFinished =
        updated.activeInnings === 1 &&
        (
          innings.runs >= updated.innings[0].runs + 1 ||
          innings.wickets >= 10 ||
          innings.balls >= updated.oversLimit * 6
        );

      if (secondInningsFinished) {
        updated.status = "completed";
      }

      return updated;
    });
  };

  const undoBall = () => {
    setMatch((prev) => {
      const updated = clone(prev);
      const innings = updated.innings[updated.activeInnings];

      if (!innings.history.length) return prev;

      const previous = innings.history.pop();
      const history = innings.history;

      Object.assign(innings, previous);
      innings.history = history;

      updated.status = "in_progress";

      return updated;
    });
  };

  const startSecondInnings = () => {
    if (
      match.activeInnings !== 0 ||
      !inningsOver ||
      match.status !== "in_progress"
    ) return;

    setMatch((prev) => ({
      ...prev,
      activeInnings: 1,
      striker: "",
      nonStriker: "",
      bowler: "",
    }));
  };

  const abandonMatch = () => {
    if (!window.confirm("Are you sure you want to abandon this match?")) {
      return;
    }

    updateField("status", "abandoned");
  };

  const newMatch = () => {
    if (!window.confirm("Start a new match? Previous match data will be replaced.")) {
      return;
    }

    setMatch(createMatch());
  };

  const getResult = () => {
    const first = match.innings[0];
    const second = match.innings[1];

    if (match.status === "abandoned") return "Match Abandoned";

    if (match.status !== "completed") return "";

    if (second.runs > first.runs) {
      return `${second.battingTeam} won by ${10 - second.wickets} wickets`;
    }

    if (second.runs === first.runs) return "Match Tied";

    return `${first.battingTeam} won by ${first.runs - second.runs} runs`;
  };

  const Scorecard = ({ innings, number }) => (
    <section className="card scorecard">
      <div className="scorecard-heading">
        <div>
          <p className="eyebrow">INNINGS {number}</p>
          <h2>{innings.battingTeam}</h2>
        </div>

        <div className="scorecard-total">
          {innings.runs}/{innings.wickets}
          <small>
            {Math.floor(innings.balls / 6)}.{innings.balls % 6} overs
          </small>
        </div>
      </div>

      <h3 className="table-heading">Batting</h3>

      <div className="table-scroll">
        <table className="score-table">
          <thead>
            <tr>
              <th>Batter</th>
              <th>R</th>
              <th>B</th>
              <th>4s</th>
              <th>6s</th>
            </tr>
          </thead>

          <tbody>
            {Object.entries(innings.batters).map(([name, player]) => (
              <tr key={name}>
                <td>
                  <strong>{name}</strong>
                  <small>{player.out ? "Out" : "Not out"}</small>
                </td>
                <td>{player.runs}</td>
                <td>{player.balls}</td>
                <td>{player.fours}</td>
                <td>{player.sixes}</td>
              </tr>
            ))}

            {Object.keys(innings.batters).length === 0 && (
              <tr>
                <td colSpan="5">No batting records yet</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="extras-line">
        Extras: {innings.extras}
      </p>

      <h3 className="table-heading">Bowling</h3>

      <div className="table-scroll">
        <table className="score-table">
          <thead>
            <tr>
              <th>Bowler</th>
              <th>O</th>
              <th>R</th>
              <th>W</th>
            </tr>
          </thead>

          <tbody>
            {Object.entries(innings.bowlers).map(([name, player]) => (
              <tr key={name}>
                <td><strong>{name}</strong></td>
                <td>
                  {Math.floor(player.balls / 6)}.{player.balls % 6}
                </td>
                <td>{player.runs}</td>
                <td>{player.wickets}</td>
              </tr>
            ))}

            {Object.keys(innings.bowlers).length === 0 && (
              <tr>
                <td colSpan="4">No bowling records yet</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="app">
      <header className="navbar">
        <div className="brand">
          🏏 Local<span className="green">Cricket</span>
        </div>
        <span className="live-indicator">
          {match.status === "in_progress" ? "● LIVE MATCH" : match.status.toUpperCase()}
        </span>
      </header>

      <main className="container">
        <section className="welcome">
          <div>
            <p className="eyebrow">CRICKET MANAGEMENT</p>
            <h1>Match Dashboard</h1>
            <p>Live scoring and match scorecards</p>
          </div>
          <button className="reset-btn" onClick={newMatch}>
            + New Match
          </button>
        </section>

        <section className="card">
          <h2>Match Setup</h2>

          <div className="setup-grid">
            <label>
              Team 1
              <input
                value={match.teamA}
                disabled={match.activeInnings !== 0 || current.balls > 0}
                onChange={(e) => updateTeam("teamA", e.target.value)}
              />
            </label>

            <label>
              Team 2
              <input
                value={match.teamB}
                disabled={match.activeInnings !== 0 || current.balls > 0}
                onChange={(e) => updateTeam("teamB", e.target.value)}
              />
            </label>

            <label>
              Total Overs
              <input
                type="number"
                min="1"
                max="50"
                value={match.oversLimit}
                disabled={match.activeInnings !== 0 || current.balls > 0}
                onChange={(e) =>
                  updateField(
                    "oversLimit",
                    Math.min(50, Math.max(1, Number(e.target.value) || 1))
                  )
                }
              />
            </label>
          </div>
        </section>

        <section className="card">
          <h2>Players Information</h2>

          <div className="setup-grid">
            <label>
              Current Batter / Striker *
              <input
                placeholder="Striker name"
                value={match.striker}
                disabled={match.status !== "in_progress"}
                onChange={(e) => changePlayer("striker", e.target.value)}
              />
            </label>

            <label>
              Non-striker *
              <input
                placeholder="Non-striker name"
                value={match.nonStriker}
                disabled={match.status !== "in_progress"}
                onChange={(e) => changePlayer("nonStriker", e.target.value)}
              />
            </label>

            <label>
              Current Bowler *
              <input
                placeholder="Bowler name"
                value={match.bowler}
                disabled={match.status !== "in_progress"}
                onChange={(e) => changePlayer("bowler", e.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="scoreboard">
          <div className="match-label">
            <span>INNINGS {match.activeInnings + 1}</span>
            <span className="live-tag">
              {match.status === "in_progress"
                ? inningsOver ? "INNINGS OVER" : "LIVE"
                : match.status.toUpperCase()}
            </span>
          </div>

          <div className="teams">
            <div className="team">
              <div className="team-icon">🏏</div>
              <h3>{current.battingTeam}</h3>
              <small>Batting</small>
            </div>

            <div className="score">
              <h1>{current.runs}/{current.wickets}</h1>
              <p>{overs} <span>/ {match.oversLimit} Overs</span></p>
            </div>

            <div className="team">
              <div className="team-icon">🏆</div>
              <h3>{current.bowlingTeam}</h3>
              <small>Bowling</small>
            </div>
          </div>

          <div className="stats">
            <div><span>RUN RATE</span><strong>{runRate}</strong></div>
            <div><span>EXTRAS</span><strong>{current.extras}</strong></div>
            <div><span>TARGET</span><strong>{target ?? "—"}</strong></div>
          </div>
        </section>

        <section className="card scoring">
          <h2>Live Scoring</h2>
          <p className="section-description">
            {inningsOver ? "This innings has ended." : "Update each delivery."}
          </p>

          <h3 className="subheading">Runs</h3>

          <div className="run-buttons">
            {[0, 1, 2, 3, 4, 6].map((run) => (
              <button
                key={run}
                disabled={match.status !== "in_progress" || inningsOver}
                className={run === 4 || run === 6 ? "boundary" : ""}
                onClick={() => recordBall(run)}
              >
                {run}
              </button>
            ))}
          </div>

          <h3 className="subheading">Wickets & Extras</h3>

          <div className="extra-buttons">
            <button
              className="wicket"
              disabled={match.status !== "in_progress" || inningsOver}
              onClick={() => recordBall(0, "wicket")}
            >
              ✕ Wicket
            </button>

            <button
              disabled={match.status !== "in_progress" || inningsOver}
              onClick={() => recordBall(0, "wide")}
            >
              Wide +1
            </button>

            <button
              disabled={match.status !== "in_progress" || inningsOver}
              onClick={() => recordBall(0, "no-ball")}
            >
              No Ball +1
            </button>
          </div>

          <div className="action-buttons">
            <button
              className="undo-btn"
              disabled={!current.history.length || match.status !== "in_progress"}
              onClick={undoBall}
            >
              ↶ Undo
            </button>
          </div>
        </section>

        {/* FIRST INNINGS SCORECARD */}
        {match.activeInnings === 1 && (
          <Scorecard innings={match.innings[0]} number={1} />
        )}

        {/* SECOND INNINGS */}
        {match.activeInnings === 0 && inningsOver && match.status === "in_progress" && (
          <section className="card next-innings">
            <h2>First Innings Completed</h2>
            <p>
              {match.teamB} needs {match.innings[0].runs + 1} runs to win.
            </p>
            <button className="complete-btn" onClick={startSecondInnings}>
              Start Second Innings →
            </button>
          </section>
        )}

        {/* SECOND INNINGS SCORECARD */}
        {match.activeInnings === 1 && (
          <Scorecard innings={match.innings[1]} number={2} />
        )}

        {/* MATCH RESULT */}
        {match.status === "completed" && (
          <section className="card result-card">
            <h2>🏆 Match Result</h2>
            <h3>{getResult()}</h3>
          </section>
        )}

        {match.status === "in_progress" && (
          <section className="card">
            <h2>Match Management</h2>
            <button className="abandon-btn" onClick={abandonMatch}>
              Abandon Match
            </button>
          </section>
        )}

        {match.status === "abandoned" && (
          <section className="card result-card">
            <h2>Match Abandoned</h2>
            <p>Both innings' saved score data are retained locally.</p>
          </section>
        )}

        <footer>
          <p>🏏 LocalCricket</p>
          <small>Match data saved automatically in this browser.</small>
        </footer>
      </main>
    </div>
  );
}
