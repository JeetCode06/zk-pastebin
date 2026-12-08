import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pastes from "./routes/pastes.js";
import { startCleanup } from "./cleanup.js";

const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express();

app.set("trust proxy",1);
app.use(helmet());
app.use(express.json({limit:"200kb"}));

app.use("/api",(req,res,next)=>{
    res.set("Cache-Control","no-store");
    next();
});
app.get("/api/health",(req,res)=>res.json({ok:true}));

const createLimiter = rateLimit({windowMs:60_000,limit:30,standardHeaders:true,legacyHeaders:false});
app.post("/api/pastes",createLimiter);
app.use("/api/pastes",pastes);
app.use("/api",(req,res)=>res.status(404).json({error:"not found"}));

const dist=path.join(__dirname,"../client/dist");
app.use(express.static(dist));
app.get("/{*splat}",(req,res)=>res.sendFile(path.join(dist,"index.html")));

app.use((err,req,res,next)=>{
    if (err.type==="entity.too.large") return res.status(413).json({error:"paste too large"});
    if (err.type==="entity.parse.failed") return res.status(400).json({error:"bad json"});
    console.error(err);
    res.status(500).json({error:"server error"});
});

const port = process.env.PORT || 3000;
app.listen(port,()=>console.log(`server on ${port}`));
startCleanup();