import {pool} from "./db.js";

export function startCleanup(everyMs=5*60*1000) {
    const run=async() => {
        try {
            const r=await pool.query("DELETE FROM pastes WHERE expires_at<=now()");
            if (r.rowCount) console.log(`cleanup: removed ${r.rowCount} expired pastes`);
        } catch(e) {
            console.error("cleanup failed:",e.message);
        }
    };
    run();
    return setInterval(run,everyMs);
}