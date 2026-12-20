import { Router, Request, Response } from "express";
import { authenticate } from "../../middlewares/auth";
import { RealtimeService } from "../../services/realtime.service";

export function createRealtimeRouter(realtime: RealtimeService) {
  const router = Router();
  router.get("/events", authenticate, (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const key = req.auth?.actorType === "MERCHANT"
      ? `MERCHANT:${req.auth.id.toString()}`
      : req.auth?.actorType === "ADMIN"
        ? "ADMIN:all"
        : `USER:${req.auth!.id.toString()}`;
    const listener = (payload: object) => res.write(`data: ${JSON.stringify(payload)}\n\n`);
    realtime.subscribe(key, listener);

    const heartbeat = setInterval(() => res.write(": ping\n\n"), 25_000);
    req.on("close", () => {
      clearInterval(heartbeat);
      realtime.unsubscribe(key, listener);
    });
  });
  return router;
}
