require("dotenv").config();
const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ message: "Habit Tracker API is running" });
});

app.get("/api/habits", async (_req, res) => {
  try {
    const [habits] = await pool.query(
      "SELECT id, habit_name, completed, created_at FROM habits ORDER BY id DESC"
    );
    res.json(habits);
  } catch (error) {
    console.error("GET /api/habits:", error.message);
    res.status(500).json({ message: "Could not load habits. Check your database setup." });
  }
});

app.post("/api/habits", async (req, res) => {
  const habitName = String(req.body.habit_name || "").trim();

  if (!habitName) {
    return res.status(400).json({ message: "Please enter a habit name." });
  }
  if (habitName.length > 120) {
    return res.status(400).json({ message: "Habit name must be 120 characters or fewer." });
  }

  try {
    const [result] = await pool.query(
      "INSERT INTO habits (habit_name) VALUES (?)",
      [habitName]
    );
    const [rows] = await pool.query(
      "SELECT id, habit_name, completed, created_at FROM habits WHERE id = ?",
      [result.insertId]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error("POST /api/habits:", error.message);
    res.status(500).json({ message: "Could not save the habit." });
  }
});

app.patch("/api/habits/:id", async (req, res) => {
  const id = Number(req.params.id);
  const completed = req.body.completed;

  if (!Number.isInteger(id) || id < 1 || typeof completed !== "boolean") {
    return res.status(400).json({ message: "A valid habit ID and completed value are required." });
  }

  try {
    const [result] = await pool.query(
      "UPDATE habits SET completed = ? WHERE id = ?",
      [completed, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Habit not found." });
    }
    const [rows] = await pool.query(
      "SELECT id, habit_name, completed, created_at FROM habits WHERE id = ?",
      [id]
    );
    res.json(rows[0]);
  } catch (error) {
    console.error("PATCH /api/habits/:id:", error.message);
    res.status(500).json({ message: "Could not update the habit." });
  }
});

app.delete("/api/habits/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "Invalid habit ID." });
  }

  try {
    const [result] = await pool.query("DELETE FROM habits WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Habit not found." });
    }
    res.json({ message: "Habit deleted." });
  } catch (error) {
    console.error("DELETE /api/habits/:id:", error.message);
    res.status(500).json({ message: "Could not delete the habit." });
  }
});

// Optional AI feature. The API key stays on the backend, never in React.
app.post("/api/ai/suggestions", async (req, res) => {
  const goal = String(req.body.goal || "build a healthier daily routine").trim().slice(0, 300);
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({
      message: "AI is not configured yet. Add OPENAI_API_KEY to backend/.env. The habit tracker works without it."
    });
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "Suggest exactly 5 short, realistic daily habits. Return only a JSON array of strings, with no markdown."
          },
          {
            role: "user",
            content: `Suggest habits for this goal: ${goal}`
          }
        ],
        temperature: 0.7
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("AI provider error:", data.error?.message || response.statusText);
      return res.status(502).json({ message: "The AI service could not generate suggestions. Check your API key and try again." });
    }

    const content = data.choices?.[0]?.message?.content || "[]";
    let suggestions;
    try {
      suggestions = JSON.parse(content);
    } catch {
      suggestions = content.split("\n").map(line => line.replace(/^[-*\d.\s]+/, "").trim()).filter(Boolean);
    }
    res.json({ suggestions: Array.isArray(suggestions) ? suggestions.slice(0, 5) : [] });
  } catch (error) {
    console.error("AI suggestions:", error.message);
    res.status(500).json({ message: "Could not connect to the AI service." });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});
