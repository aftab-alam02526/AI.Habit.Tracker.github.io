import { useEffect, useMemo, useState } from "react";

const API_URL = "http://localhost:5000/api";

function App() {
  const [habits, setHabits] = useState([]);
  const [habitName, setHabitName] = useState("");
  const [goal, setGoal] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");
  const [aiMessage, setAiMessage] = useState("");

  async function loadHabits() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/habits`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load habits.");
      setHabits(data);
    } catch (err) {
      setError(`${err.message} Make sure MySQL and the backend are running.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHabits();
  }, []);

  async function addHabit(event) {
    event.preventDefault();
    if (!habitName.trim()) return;

    try {
      const response = await fetch(`${API_URL}/habits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ habit_name: habitName.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not add habit.");
      setHabits(current => [data, ...current]);
      setHabitName("");
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleHabit(habit) {
    try {
      const response = await fetch(`${API_URL}/habits/${habit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !Boolean(habit.completed) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not update habit.");
      setHabits(current => current.map(item => item.id === habit.id ? data : item));
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteHabit(id) {
    try {
      const response = await fetch(`${API_URL}/habits/${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete habit.");
      setHabits(current => current.filter(habit => habit.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function getSuggestions(event) {
    event.preventDefault();
    setAiLoading(true);
    setAiMessage("");
    setSuggestions([]);
    try {
      const response = await fetch(`${API_URL}/ai/suggestions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not get suggestions.");
      setSuggestions(data.suggestions || []);
    } catch (err) {
      setAiMessage(err.message);
    } finally {
      setAiLoading(false);
    }
  }

  const completedCount = habits.filter(habit => Boolean(habit.completed)).length;
  const progress = useMemo(
    () => habits.length ? Math.round((completedCount / habits.length) * 100) : 0,
    [completedCount, habits.length]
  );

  return (
    <main className="page">
      <header className="topbar">
        <a className="brand" href="/">Habit<span>Flow</span></a>
        <span className="today">Small steps, every day</span>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">YOUR DAILY ROUTINE</p>
          <h1>Build better habits.<br /><span>One day at a time.</span></h1>
          <p className="intro">Keep track of the small actions that help you reach your goals.</p>
        </div>
        <div className="progress-card">
          <p>Today's progress</p>
          <strong>{progress}%</strong>
          <div className="progress-track"><div style={{ width: `${progress}%` }} /></div>
          <small>{completedCount} of {habits.length} habits completed</small>
        </div>
      </section>

      {error && <div className="notice error" role="alert">{error}</div>}

      <section className="content-grid">
        <div className="panel habits-panel">
          <div className="section-heading">
            <div><p className="eyebrow">STAY CONSISTENT</p><h2>My habits</h2></div>
            <span className="count">{habits.length} total</span>
          </div>

          <form className="add-form" onSubmit={addHabit}>
            <input
              value={habitName}
              onChange={event => setHabitName(event.target.value)}
              placeholder="e.g. Read for 15 minutes"
              maxLength="120"
              aria-label="New habit name"
            />
            <button type="submit" disabled={!habitName.trim()}>Add habit</button>
          </form>

          {loading ? <p className="empty">Loading habits...</p> : habits.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">✦</div>
              <h3>No habits yet</h3>
              <p>Add your first habit above and start building your routine.</p>
            </div>
          ) : (
            <ul className="habit-list">
              {habits.map(habit => (
                <li className={`habit-item ${habit.completed ? "is-complete" : ""}`} key={habit.id}>
                  <label className="habit-label">
                    <input
                      type="checkbox"
                      checked={Boolean(habit.completed)}
                      onChange={() => toggleHabit(habit)}
                    />
                    <span className="custom-check" />
                    <span className="habit-name">{habit.habit_name}</span>
                  </label>
                  <button className="delete-button" onClick={() => deleteHabit(habit.id)} aria-label={`Delete ${habit.habit_name}`}>Delete</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="panel ai-panel">
          <div className="ai-icon">✧</div>
          <p className="eyebrow">A LITTLE HELP FROM AI</p>
          <h2>Need an idea?</h2>
          <p className="muted">Tell us what you want to improve and get simple habit ideas.</p>
          <form onSubmit={getSuggestions}>
            <label htmlFor="goal">Your goal</label>
            <input
              id="goal"
              value={goal}
              onChange={event => setGoal(event.target.value)}
              placeholder="e.g. become more active"
              maxLength="300"
            />
            <button className="ai-button" type="submit" disabled={aiLoading}>
              {aiLoading ? "Thinking..." : "Suggest habits"}
            </button>
          </form>
          {aiMessage && <p className="ai-message" role="status">{aiMessage}</p>}
          {suggestions.length > 0 && (
            <div className="suggestion-list">
              <h3>Suggested habits</h3>
              {suggestions.map((suggestion, index) => (
                <button className="suggestion" key={`${suggestion}-${index}`} onClick={() => setHabitName(suggestion)}>
                  <span>{suggestion}</span><span>＋</span>
                </button>
              ))}
              <small>Choose a suggestion to place it in the Add habit box.</small>
            </div>
          )}
        </aside>
      </section>
      <footer>Made for steady progress, not perfection.</footer>
    </main>
  );
}

export default App;
