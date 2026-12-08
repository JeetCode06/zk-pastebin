import { Router } from "express";
import crypto from "node:crypto";
import { pool } from "../db.js";

const router = Router();
const EXPIRIES = [600,3600,86400];
const B64URL = /^[A-Za-z0-9_-]+$/;
const ID_RE = /^[A-Za-z0-9_-]{12}$/;
const byteLen = (s) => Math.floor((s.length*3)/4);
const notFound= (res) => res.status(404).json( {error:"not found"} );
const bad = (res,msg) => res.status(400).json( {error: msg} );

router.post("/", async(req,res)=> {
    const { ciphertext, iv, expiresInSeconds, burn, salt, kdfIterations } = req.body ?? {};
    if (typeof ciphertext !== "string" || !B64URL.test(ciphertext) || byteLen(ciphertext)<16) return bad (res,"bad ciphertext");
    if (typeof iv !== "string" || !B64URL.test(iv) || byteLen(iv)!==12) return bad(res, "bad iv");
    if (!EXPIRIES.includes(expiresInSeconds)) return bad(res,"bad expiry");
    if (typeof burn !== "boolean") return bad(res,"bad burn flag");
    if (salt!=null) {
        if (typeof salt !== "string" || !B64URL.test(salt) || byteLen(salt)!==16) return bad(res,"bad salt");
        if (!Number.isInteger(kdfIterations) || kdfIterations<100000 || kdfIterations>2000000) return bad(res,"bad iterations");
    }
    for (let attempt=0;attempt<3;attempt++) {
        const id=crypto.randomBytes(9).toString("base64url");
        try {
            await pool.query(
                `INSERT INTO pastes (id,ciphertext,iv,salt,kdf_iterations,burn,expires_at)
                VALUES ($1,$2,$3,$4,$5,$6,now()+($7::int*interval '1 second'))`,
                [id,ciphertext,iv,salt??null,kdfIterations??null,burn,expiresInSeconds]
            );
            return res.status(201).json({id});
        } catch (e) {
            if (e.code!=="23505") throw e;
        }
    }
    throw new Error("could not generate a unique id");
});

router.get("/:id/meta",async(req,res) => {
    if (!ID_RE.test(req.params.id)) return notFound(res);
    const { rows }=await pool.query(
        "SELECT burn,salt,kdf_iterations FROM pastes where id=$1 AND expires_at > now()",
        [req.params.id]
    );
    if (!rows[0]) return notFound(res);
    const r=rows[0];
    res.json({burn:r.burn,hasPassword:r.salt!==null,salt:r.salt,kdfIterations:r.kdf_iterations});
});

router.head("/:id",(req,res)=>res.sendStatus(405));

router.get("/:id",async(req,res)=>{
    const id=req.params.id;
    if (!ID_RE.test(id)) return notFound(res);

    let {rows} = await pool.query(
        `DELETE FROM pastes WHERE id=$1 AND burn AND expires_at>now()
        RETURNING ciphertext,iv,salt,kdf_iterations`,
        [id]  
    );
    if (!rows[0]) {
        ({rows}=await pool.query(
            `SELECT ciphertext,iv,salt,kdf_iterations FROM pastes
            WHERE id = $1 AND NOT burn AND expires_at > now()`,
            [id]
        ));
    }
    if (!rows[0]) return notFound(res);
    const r=rows[0];
    res.json({ciphertext:r.ciphertext,iv:r.iv,salt:r.salt,kdfIterations:r.kdf_iterations});
});

export default router;