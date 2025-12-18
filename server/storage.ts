import {
  users, teams, players, matches, innings, battingPerformances, bowlingPerformances, balls, liveState,
  type User, type InsertUser,
  type Team, type InsertTeam,
  type Player, type InsertPlayer,
  type Match, type InsertMatch,
  type Innings, type InsertInnings,
  type BattingPerformance, type InsertBattingPerformance,
  type BowlingPerformance, type InsertBowlingPerformance,
  type Ball, type InsertBall,
  type LiveState, type InsertLiveState,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  sessionStore: session.Store;
  
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserRole(id: string, role: string): Promise<User | undefined>;
  getUsersCount(): Promise<number>;
  
  // Teams
  getTeams(): Promise<Team[]>;
  getTeam(id: string): Promise<Team | undefined>;
  createTeam(team: InsertTeam): Promise<Team>;
  updateTeam(id: string, team: Partial<InsertTeam>): Promise<Team | undefined>;
  deleteTeam(id: string): Promise<void>;
  
  // Players
  getPlayers(teamId?: string): Promise<Player[]>;
  getPlayer(id: string): Promise<Player | undefined>;
  createPlayer(player: InsertPlayer): Promise<Player>;
  updatePlayer(id: string, player: Partial<InsertPlayer>): Promise<Player | undefined>;
  deletePlayer(id: string): Promise<void>;
  
  // Matches
  getMatches(): Promise<Match[]>;
  getMatch(id: string): Promise<Match | undefined>;
  createMatch(match: InsertMatch): Promise<Match>;
  updateMatch(id: string, match: Partial<InsertMatch>): Promise<Match | undefined>;
  deleteMatch(id: string): Promise<void>;
  
  // Innings
  getInnings(matchId: string): Promise<Innings[]>;
  getInningsById(id: string): Promise<Innings | undefined>;
  createInnings(inningsData: InsertInnings): Promise<Innings>;
  updateInnings(id: string, inningsData: Partial<InsertInnings>): Promise<Innings | undefined>;
  
  // Batting Performances
  getBattingPerformances(inningsId: string): Promise<BattingPerformance[]>;
  createBattingPerformance(performance: InsertBattingPerformance): Promise<BattingPerformance>;
  updateBattingPerformance(id: string, performance: Partial<InsertBattingPerformance>): Promise<BattingPerformance | undefined>;
  
  // Bowling Performances
  getBowlingPerformances(inningsId: string): Promise<BowlingPerformance[]>;
  createBowlingPerformance(performance: InsertBowlingPerformance): Promise<BowlingPerformance>;
  updateBowlingPerformance(id: string, performance: Partial<InsertBowlingPerformance>): Promise<BowlingPerformance | undefined>;
  
  // Balls
  getBalls(inningsId: string): Promise<Ball[]>;
  getRecentBalls(inningsId: string, limit?: number): Promise<Ball[]>;
  createBall(ball: InsertBall): Promise<Ball>;
  
  // Live State
  getLiveState(matchId: string): Promise<LiveState | undefined>;
  createLiveState(state: InsertLiveState): Promise<LiveState>;
  updateLiveState(matchId: string, state: Partial<InsertLiveState>): Promise<LiveState | undefined>;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({ pool, createTableIfMissing: true });
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUserRole(id: string, role: string): Promise<User | undefined> {
    const [user] = await db.update(users).set({ role }).where(eq(users.id, id)).returning();
    return user || undefined;
  }

  async getUsersCount(): Promise<number> {
    const result = await db.select().from(users);
    return result.length;
  }

  // Teams
  async getTeams(): Promise<Team[]> {
    return db.select().from(teams);
  }

  async getTeam(id: string): Promise<Team | undefined> {
    const [team] = await db.select().from(teams).where(eq(teams.id, id));
    return team || undefined;
  }

  async createTeam(team: InsertTeam): Promise<Team> {
    const [created] = await db.insert(teams).values(team).returning();
    return created;
  }

  async updateTeam(id: string, team: Partial<InsertTeam>): Promise<Team | undefined> {
    const [updated] = await db.update(teams).set(team).where(eq(teams.id, id)).returning();
    return updated || undefined;
  }

  async deleteTeam(id: string): Promise<void> {
    await db.delete(teams).where(eq(teams.id, id));
  }

  // Players
  async getPlayers(teamId?: string): Promise<Player[]> {
    if (teamId) {
      return db.select().from(players).where(eq(players.teamId, teamId));
    }
    return db.select().from(players);
  }

  async getPlayer(id: string): Promise<Player | undefined> {
    const [player] = await db.select().from(players).where(eq(players.id, id));
    return player || undefined;
  }

  async createPlayer(player: InsertPlayer): Promise<Player> {
    const [created] = await db.insert(players).values(player).returning();
    return created;
  }

  async updatePlayer(id: string, player: Partial<InsertPlayer>): Promise<Player | undefined> {
    const [updated] = await db.update(players).set(player).where(eq(players.id, id)).returning();
    return updated || undefined;
  }

  async deletePlayer(id: string): Promise<void> {
    await db.delete(players).where(eq(players.id, id));
  }

  // Matches
  async getMatches(): Promise<Match[]> {
    return db.select().from(matches).orderBy(desc(matches.createdAt));
  }

  async getMatch(id: string): Promise<Match | undefined> {
    const [match] = await db.select().from(matches).where(eq(matches.id, id));
    return match || undefined;
  }

  async createMatch(match: InsertMatch): Promise<Match> {
    const [created] = await db.insert(matches).values(match).returning();
    return created;
  }

  async updateMatch(id: string, match: Partial<InsertMatch>): Promise<Match | undefined> {
    const [updated] = await db.update(matches).set(match).where(eq(matches.id, id)).returning();
    return updated || undefined;
  }

  async deleteMatch(id: string): Promise<void> {
    await db.delete(matches).where(eq(matches.id, id));
  }

  // Innings
  async getInnings(matchId: string): Promise<Innings[]> {
    return db.select().from(innings).where(eq(innings.matchId, matchId));
  }

  async getInningsById(id: string): Promise<Innings | undefined> {
    const [result] = await db.select().from(innings).where(eq(innings.id, id));
    return result || undefined;
  }

  async createInnings(inningsData: InsertInnings): Promise<Innings> {
    const [created] = await db.insert(innings).values(inningsData).returning();
    return created;
  }

  async updateInnings(id: string, inningsData: Partial<InsertInnings>): Promise<Innings | undefined> {
    const [updated] = await db.update(innings).set(inningsData).where(eq(innings.id, id)).returning();
    return updated || undefined;
  }

  // Batting Performances
  async getBattingPerformances(inningsId: string): Promise<BattingPerformance[]> {
    return db.select().from(battingPerformances).where(eq(battingPerformances.inningsId, inningsId));
  }

  async createBattingPerformance(performance: InsertBattingPerformance): Promise<BattingPerformance> {
    const [created] = await db.insert(battingPerformances).values(performance).returning();
    return created;
  }

  async updateBattingPerformance(id: string, performance: Partial<InsertBattingPerformance>): Promise<BattingPerformance | undefined> {
    const [updated] = await db.update(battingPerformances).set(performance).where(eq(battingPerformances.id, id)).returning();
    return updated || undefined;
  }

  // Bowling Performances
  async getBowlingPerformances(inningsId: string): Promise<BowlingPerformance[]> {
    return db.select().from(bowlingPerformances).where(eq(bowlingPerformances.inningsId, inningsId));
  }

  async createBowlingPerformance(performance: InsertBowlingPerformance): Promise<BowlingPerformance> {
    const [created] = await db.insert(bowlingPerformances).values(performance).returning();
    return created;
  }

  async updateBowlingPerformance(id: string, performance: Partial<InsertBowlingPerformance>): Promise<BowlingPerformance | undefined> {
    const [updated] = await db.update(bowlingPerformances).set(performance).where(eq(bowlingPerformances.id, id)).returning();
    return updated || undefined;
  }

  // Balls
  async getBalls(inningsId: string): Promise<Ball[]> {
    return db.select().from(balls).where(eq(balls.inningsId, inningsId));
  }

  async getRecentBalls(inningsId: string, limit: number = 6): Promise<Ball[]> {
    return db.select().from(balls).where(eq(balls.inningsId, inningsId)).orderBy(desc(balls.timestamp)).limit(limit);
  }

  async createBall(ball: InsertBall): Promise<Ball> {
    const [created] = await db.insert(balls).values(ball).returning();
    return created;
  }

  // Live State
  async getLiveState(matchId: string): Promise<LiveState | undefined> {
    const [state] = await db.select().from(liveState).where(eq(liveState.matchId, matchId));
    return state || undefined;
  }

  async createLiveState(state: InsertLiveState): Promise<LiveState> {
    const [created] = await db.insert(liveState).values(state).returning();
    return created;
  }

  async updateLiveState(matchId: string, state: Partial<InsertLiveState>): Promise<LiveState | undefined> {
    const [updated] = await db.update(liveState).set(state).where(eq(liveState.matchId, matchId)).returning();
    return updated || undefined;
  }
}

export const storage = new DatabaseStorage();
