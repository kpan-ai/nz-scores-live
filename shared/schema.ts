import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users with roles (admin, scorer, viewer)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("viewer"), // admin, scorer, viewer
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Teams
export const teams = pgTable("teams", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  color: text("color").notNull().default("#000000"),
});

export const insertTeamSchema = createInsertSchema(teams).omit({ id: true });
export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type Team = typeof teams.$inferSelect;

// Players
export const players = pgTable("players", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id),
  name: text("name").notNull(),
  battingStyle: text("batting_style").default("right-handed"),
  bowlingStyle: text("bowling_style").default("right-arm medium"),
});

export const insertPlayerSchema = createInsertSchema(players).omit({ id: true });
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type Player = typeof players.$inferSelect;

// Matches
export const matches = pgTable("matches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  homeTeamId: varchar("home_team_id").notNull().references(() => teams.id),
  awayTeamId: varchar("away_team_id").notNull().references(() => teams.id),
  venue: text("venue").notNull(),
  matchType: text("match_type").notNull().default("T20"), // T20, ODI, Test, etc.
  overs: integer("overs").notNull().default(20),
  status: text("status").notNull().default("upcoming"), // upcoming, live, completed
  tossWinner: varchar("toss_winner"),
  tossDecision: text("toss_decision"), // bat, bowl
  winner: varchar("winner"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMatchSchema = createInsertSchema(matches).omit({ id: true, createdAt: true });
export type InsertMatch = z.infer<typeof insertMatchSchema>;
export type Match = typeof matches.$inferSelect;

// Innings
export const innings = pgTable("innings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  matchId: varchar("match_id").notNull().references(() => matches.id),
  battingTeamId: varchar("batting_team_id").notNull().references(() => teams.id),
  bowlingTeamId: varchar("bowling_team_id").notNull().references(() => teams.id),
  inningsNumber: integer("innings_number").notNull().default(1),
  runs: integer("runs").notNull().default(0),
  wickets: integer("wickets").notNull().default(0),
  overs: integer("overs_completed").notNull().default(0),
  balls: integer("balls").notNull().default(0), // 0-5 within the over
  extras: integer("extras").notNull().default(0),
  isComplete: boolean("is_complete").notNull().default(false),
});

export const insertInningsSchema = createInsertSchema(innings).omit({ id: true });
export type InsertInnings = z.infer<typeof insertInningsSchema>;
export type Innings = typeof innings.$inferSelect;

// Batting Performance
export const battingPerformances = pgTable("batting_performances", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  inningsId: varchar("innings_id").notNull().references(() => innings.id),
  playerId: varchar("player_id").notNull().references(() => players.id),
  runs: integer("runs").notNull().default(0),
  balls: integer("balls").notNull().default(0),
  fours: integer("fours").notNull().default(0),
  sixes: integer("sixes").notNull().default(0),
  isOut: boolean("is_out").notNull().default(false),
  dismissalType: text("dismissal_type"),
  bowlerId: varchar("bowler_id"),
  fielderId: varchar("fielder_id"),
  battingOrder: integer("batting_order").notNull(),
});

export const insertBattingPerformanceSchema = createInsertSchema(battingPerformances).omit({ id: true });
export type InsertBattingPerformance = z.infer<typeof insertBattingPerformanceSchema>;
export type BattingPerformance = typeof battingPerformances.$inferSelect;

// Bowling Performance
export const bowlingPerformances = pgTable("bowling_performances", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  inningsId: varchar("innings_id").notNull().references(() => innings.id),
  playerId: varchar("player_id").notNull().references(() => players.id),
  overs: integer("overs").notNull().default(0),
  balls: integer("balls").notNull().default(0),
  maidens: integer("maidens").notNull().default(0),
  runs: integer("runs").notNull().default(0),
  wickets: integer("wickets").notNull().default(0),
  wides: integer("wides").notNull().default(0),
  noBalls: integer("no_balls").notNull().default(0),
});

export const insertBowlingPerformanceSchema = createInsertSchema(bowlingPerformances).omit({ id: true });
export type InsertBowlingPerformance = z.infer<typeof insertBowlingPerformanceSchema>;
export type BowlingPerformance = typeof bowlingPerformances.$inferSelect;

// Ball-by-ball
export const balls = pgTable("balls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  inningsId: varchar("innings_id").notNull().references(() => innings.id),
  overNumber: integer("over_number").notNull(),
  ballNumber: integer("ball_number").notNull(), // 1-6 (legal balls), can exceed for extras
  batsmanId: varchar("batsman_id").notNull().references(() => players.id),
  bowlerId: varchar("bowler_id").notNull().references(() => players.id),
  runs: integer("runs").notNull().default(0),
  extras: integer("extras").notNull().default(0),
  extraType: text("extra_type"), // wide, no-ball, bye, leg-bye
  isWicket: boolean("is_wicket").notNull().default(false),
  wicketType: text("wicket_type"),
  isBoundary: boolean("is_boundary").notNull().default(false),
  commentary: text("commentary"),
  timestamp: timestamp("timestamp").defaultNow(),
});

export const insertBallSchema = createInsertSchema(balls).omit({ id: true, timestamp: true });
export type InsertBall = z.infer<typeof insertBallSchema>;
export type Ball = typeof balls.$inferSelect;

// Live scoring state (current batsmen on crease, current bowler)
export const liveState = pgTable("live_state", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  matchId: varchar("match_id").notNull().references(() => matches.id).unique(),
  currentInningsId: varchar("current_innings_id").references(() => innings.id),
  striker: varchar("striker_id").references(() => players.id),
  nonStriker: varchar("non_striker_id").references(() => players.id),
  currentBowler: varchar("current_bowler_id").references(() => players.id),
});

export const insertLiveStateSchema = createInsertSchema(liveState).omit({ id: true });
export type InsertLiveState = z.infer<typeof insertLiveStateSchema>;
export type LiveState = typeof liveState.$inferSelect;

// Relations
export const teamsRelations = relations(teams, ({ many }) => ({
  players: many(players),
}));

export const playersRelations = relations(players, ({ one }) => ({
  team: one(teams, { fields: [players.teamId], references: [teams.id] }),
}));

export const matchesRelations = relations(matches, ({ one, many }) => ({
  homeTeam: one(teams, { fields: [matches.homeTeamId], references: [teams.id] }),
  awayTeam: one(teams, { fields: [matches.awayTeamId], references: [teams.id] }),
  innings: many(innings),
}));

export const inningsRelations = relations(innings, ({ one, many }) => ({
  match: one(matches, { fields: [innings.matchId], references: [matches.id] }),
  battingTeam: one(teams, { fields: [innings.battingTeamId], references: [teams.id] }),
  bowlingTeam: one(teams, { fields: [innings.bowlingTeamId], references: [teams.id] }),
  battingPerformances: many(battingPerformances),
  bowlingPerformances: many(bowlingPerformances),
  balls: many(balls),
}));

export const battingPerformancesRelations = relations(battingPerformances, ({ one }) => ({
  innings: one(innings, { fields: [battingPerformances.inningsId], references: [innings.id] }),
  player: one(players, { fields: [battingPerformances.playerId], references: [players.id] }),
}));

export const bowlingPerformancesRelations = relations(bowlingPerformances, ({ one }) => ({
  innings: one(innings, { fields: [bowlingPerformances.inningsId], references: [innings.id] }),
  player: one(players, { fields: [bowlingPerformances.playerId], references: [players.id] }),
}));

export const ballsRelations = relations(balls, ({ one }) => ({
  innings: one(innings, { fields: [balls.inningsId], references: [innings.id] }),
  batsman: one(players, { fields: [balls.batsmanId], references: [players.id] }),
  bowler: one(players, { fields: [balls.bowlerId], references: [players.id] }),
}));
