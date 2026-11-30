import express from "express";
import helmet from "helmet";

const app = express();
app.use(helmet());

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.listen(3000, () => console.log("server on 3000"));