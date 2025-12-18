import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth, requireAdmin, requireScorer } from "./auth";
import { insertTeamSchema, insertPlayerSchema, insertMatchSchema, insertInningsSchema, insertBallSchema } from "@shared/schema";

// WebSocket clients for real-time updates
const clients = new Map<string, Set<WebSocket>>();

function broadcastToMatch(matchId: string, data: any) {
  const matchClients = clients.get(matchId);
  if (matchClients) {
    const message = JSON.stringify(data);
    matchClients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  setupAuth(app);

  // WebSocket server for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const matchId = url.searchParams.get("matchId");

    if (matchId) {
      if (!clients.has(matchId)) {
        clients.set(matchId, new Set());
      }
      clients.get(matchId)!.add(ws);

      ws.on("close", () => {
        clients.get(matchId)?.delete(ws);
        if (clients.get(matchId)?.size === 0) {
          clients.delete(matchId);
        }
      });
    }
  });

  // ===== TEAMS =====
  app.get("/api/teams", async (req: Request, res: Response) => {
    const teams = await storage.getTeams();
    res.json(teams);
  });

  app.get("/api/teams/:id", async (req: Request, res: Response) => {
    const team = await storage.getTeam(req.params.id);
    if (!team) return res.status(404).json({ error: "Team not found" });
    res.json(team);
  });

  app.post("/api/teams", requireAdmin, async (req: Request, res: Response) => {
    const result = insertTeamSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors });
    }
    const team = await storage.createTeam(result.data);
    res.status(201).json(team);
  });

  app.patch("/api/teams/:id", requireAdmin, async (req: Request, res: Response) => {
    const team = await storage.updateTeam(req.params.id, req.body);
    if (!team) return res.status(404).json({ error: "Team not found" });
    res.json(team);
  });

  app.delete("/api/teams/:id", requireAdmin, async (req: Request, res: Response) => {
    await storage.deleteTeam(req.params.id);
    res.sendStatus(204);
  });

  // ===== PLAYERS =====
  app.get("/api/players", async (req: Request, res: Response) => {
    const teamId = req.query.teamId as string | undefined;
    const players = await storage.getPlayers(teamId);
    res.json(players);
  });

  app.get("/api/players/:id", async (req: Request, res: Response) => {
    const player = await storage.getPlayer(req.params.id);
    if (!player) return res.status(404).json({ error: "Player not found" });
    res.json(player);
  });

  app.post("/api/players", requireAdmin, async (req: Request, res: Response) => {
    const result = insertPlayerSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors });
    }
    const player = await storage.createPlayer(result.data);
    res.status(201).json(player);
  });

  app.patch("/api/players/:id", requireAdmin, async (req: Request, res: Response) => {
    const player = await storage.updatePlayer(req.params.id, req.body);
    if (!player) return res.status(404).json({ error: "Player not found" });
    res.json(player);
  });

  app.delete("/api/players/:id", requireAdmin, async (req: Request, res: Response) => {
    await storage.deletePlayer(req.params.id);
    res.sendStatus(204);
  });

  // ===== MATCHES =====
  app.get("/api/matches", async (req: Request, res: Response) => {
    const matches = await storage.getMatches();
    res.json(matches);
  });

  app.get("/api/matches/:id", async (req: Request, res: Response) => {
    const match = await storage.getMatch(req.params.id);
    if (!match) return res.status(404).json({ error: "Match not found" });
    res.json(match);
  });

  app.post("/api/matches", requireAdmin, async (req: Request, res: Response) => {
    const result = insertMatchSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors });
    }
    const match = await storage.createMatch(result.data);
    // Create live state for the match
    await storage.createLiveState({ matchId: match.id });
    res.status(201).json(match);
  });

  app.patch("/api/matches/:id", requireAdmin, async (req: Request, res: Response) => {
    const match = await storage.updateMatch(req.params.id, req.body);
    if (!match) return res.status(404).json({ error: "Match not found" });
    broadcastToMatch(req.params.id, { type: "match_update", data: match });
    res.json(match);
  });

  app.delete("/api/matches/:id", requireAdmin, async (req: Request, res: Response) => {
    await storage.deleteMatch(req.params.id);
    res.sendStatus(204);
  });

  // ===== INNINGS =====
  app.get("/api/matches/:matchId/innings", async (req: Request, res: Response) => {
    const innings = await storage.getInnings(req.params.matchId);
    res.json(innings);
  });

  app.post("/api/matches/:matchId/innings", requireScorer, async (req: Request, res: Response) => {
    const data = { ...req.body, matchId: req.params.matchId };
    const result = insertInningsSchema.safeParse(data);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors });
    }
    const innings = await storage.createInnings(result.data);
    // Update live state
    await storage.updateLiveState(req.params.matchId, { currentInningsId: innings.id });
    broadcastToMatch(req.params.matchId, { type: "innings_start", data: innings });
    res.status(201).json(innings);
  });

  app.patch("/api/innings/:id", requireScorer, async (req: Request, res: Response) => {
    const innings = await storage.updateInnings(req.params.id, req.body);
    if (!innings) return res.status(404).json({ error: "Innings not found" });
    broadcastToMatch(innings.matchId, { type: "innings_update", data: innings });
    res.json(innings);
  });

  // ===== LIVE STATE =====
  app.get("/api/matches/:matchId/live", async (req: Request, res: Response) => {
    const state = await storage.getLiveState(req.params.matchId);
    if (!state) return res.status(404).json({ error: "Live state not found" });
    res.json(state);
  });

  app.patch("/api/matches/:matchId/live", requireScorer, async (req: Request, res: Response) => {
    const state = await storage.updateLiveState(req.params.matchId, req.body);
    if (!state) return res.status(404).json({ error: "Live state not found" });
    broadcastToMatch(req.params.matchId, { type: "live_update", data: state });
    res.json(state);
  });

  // ===== BALLS (Scoring) =====
  app.get("/api/innings/:inningsId/balls", async (req: Request, res: Response) => {
    const balls = await storage.getBalls(req.params.inningsId);
    res.json(balls);
  });

  app.get("/api/innings/:inningsId/recent", async (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 6;
    const balls = await storage.getRecentBalls(req.params.inningsId, limit);
    res.json(balls);
  });

  app.post("/api/innings/:inningsId/balls", requireScorer, async (req: Request, res: Response) => {
    const data = { ...req.body, inningsId: req.params.inningsId };
    const result = insertBallSchema.safeParse(data);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors });
    }
    
    const ball = await storage.createBall(result.data);
    
    // Update innings totals
    const innings = await storage.getInningsById(req.params.inningsId);
    if (innings) {
      const isLegalDelivery = !data.extraType || (data.extraType !== 'wide' && data.extraType !== 'no-ball');
      
      let newBalls = innings.balls;
      let newOvers = innings.overs;
      
      if (isLegalDelivery) {
        newBalls += 1;
        if (newBalls >= 6) {
          newBalls = 0;
          newOvers += 1;
        }
      }
      
      await storage.updateInnings(innings.id, {
        runs: innings.runs + data.runs + (data.extras || 0),
        wickets: data.isWicket ? innings.wickets + 1 : innings.wickets,
        overs: newOvers,
        balls: newBalls,
        extras: innings.extras + (data.extras || 0),
      });
      
      // Broadcast to all connected clients
      broadcastToMatch(innings.matchId, { 
        type: "ball", 
        data: ball,
        innings: await storage.getInningsById(innings.id)
      });
    }
    
    res.status(201).json(ball);
  });

  // ===== BATTING PERFORMANCES =====
  app.get("/api/innings/:inningsId/batting", async (req: Request, res: Response) => {
    const performances = await storage.getBattingPerformances(req.params.inningsId);
    res.json(performances);
  });

  app.post("/api/innings/:inningsId/batting", requireScorer, async (req: Request, res: Response) => {
    const data = { ...req.body, inningsId: req.params.inningsId };
    const performance = await storage.createBattingPerformance(data);
    res.status(201).json(performance);
  });

  app.patch("/api/batting/:id", requireScorer, async (req: Request, res: Response) => {
    const performance = await storage.updateBattingPerformance(req.params.id, req.body);
    if (!performance) return res.status(404).json({ error: "Performance not found" });
    res.json(performance);
  });

  // ===== BOWLING PERFORMANCES =====
  app.get("/api/innings/:inningsId/bowling", async (req: Request, res: Response) => {
    const performances = await storage.getBowlingPerformances(req.params.inningsId);
    res.json(performances);
  });

  app.post("/api/innings/:inningsId/bowling", requireScorer, async (req: Request, res: Response) => {
    const data = { ...req.body, inningsId: req.params.inningsId };
    const performance = await storage.createBowlingPerformance(data);
    res.status(201).json(performance);
  });

  app.patch("/api/bowling/:id", requireScorer, async (req: Request, res: Response) => {
    const performance = await storage.updateBowlingPerformance(req.params.id, req.body);
    if (!performance) return res.status(404).json({ error: "Performance not found" });
    res.json(performance);
  });

  return httpServer;
}
