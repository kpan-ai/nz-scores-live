import { useEffect, useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Match, Team, Player, Innings, BattingPerformance, BowlingPerformance, Ball, LiveState } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useParams, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, MapPin, Radio, TrendingUp } from "lucide-react";
import stadiumBg from "@assets/generated_images/dark_abstract_cricket_stadium_night_atmosphere.png";

export default function MatchView() {
  const { id: matchId } = useParams<{ id: string }>();

  const { data: match } = useQuery<Match>({ queryKey: ["/api/matches", matchId] });
  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: allPlayers = [] } = useQuery<Player[]>({ queryKey: ["/api/players"] });
  const { data: inningsList = [] } = useQuery<Innings[]>({ 
    queryKey: ["/api/matches", matchId, "innings"],
    enabled: !!matchId,
    refetchInterval: 3000,
  });
  const { data: liveState } = useQuery<LiveState>({ 
    queryKey: ["/api/matches", matchId, "live"],
    enabled: !!matchId,
    refetchInterval: 3000,
  });

  const currentInnings = inningsList.find(i => i.id === liveState?.currentInningsId);
  
  const { data: recentBalls = [] } = useQuery<Ball[]>({ 
    queryKey: ["/api/innings", currentInnings?.id, "recent"],
    enabled: !!currentInnings?.id,
    refetchInterval: 3000,
  });

  const { data: battingPerfs = [] } = useQuery<BattingPerformance[]>({ 
    queryKey: ["/api/innings", currentInnings?.id, "batting"],
    enabled: !!currentInnings?.id,
    refetchInterval: 3000,
  });

  const { data: bowlingPerfs = [] } = useQuery<BowlingPerformance[]>({ 
    queryKey: ["/api/innings", currentInnings?.id, "bowling"],
    enabled: !!currentInnings?.id,
    refetchInterval: 3000,
  });

  // WebSocket for real-time updates
  useEffect(() => {
    if (!matchId) return;
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws?matchId=${matchId}`);

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'ball' || data.type === 'innings_update') {
        queryClient.invalidateQueries({ queryKey: ["/api/matches", matchId, "innings"] });
        queryClient.invalidateQueries({ queryKey: ["/api/innings", currentInnings?.id, "recent"] });
        queryClient.invalidateQueries({ queryKey: ["/api/innings", currentInnings?.id, "batting"] });
        queryClient.invalidateQueries({ queryKey: ["/api/innings", currentInnings?.id, "bowling"] });
      }
      
      if (data.type === 'live_update') {
        queryClient.invalidateQueries({ queryKey: ["/api/matches", matchId, "live"] });
      }
    };

    return () => ws.close();
  }, [matchId, currentInnings?.id]);

  const homeTeam = teams.find(t => t.id === match?.homeTeamId);
  const awayTeam = teams.find(t => t.id === match?.awayTeamId);
  const battingTeam = teams.find(t => t.id === currentInnings?.battingTeamId);
  
  const striker = allPlayers.find(p => p.id === liveState?.striker);
  const nonStriker = allPlayers.find(p => p.id === liveState?.nonStriker);
  const currentBowler = allPlayers.find(p => p.id === liveState?.currentBowler);

  const strikerPerf = battingPerfs.find(p => p.playerId === striker?.id);
  const nonStrikerPerf = battingPerfs.find(p => p.playerId === nonStriker?.id);
  const bowlerPerf = bowlingPerfs.find(p => p.playerId === currentBowler?.id);

  if (!match) {
    return <div className="min-h-screen flex items-center justify-center">Loading match...</div>;
  }

  const currentOver = `${currentInnings?.overs || 0}.${currentInnings?.balls || 0}`;
  const runRate = currentInnings && (currentInnings.overs > 0 || currentInnings.balls > 0)
    ? (currentInnings.runs / (currentInnings.overs + currentInnings.balls / 6)).toFixed(2)
    : "0.00";

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      {/* Header Section */}
      <div className="relative w-full h-[40vh] min-h-[400px] flex flex-col justify-end overflow-hidden border-b border-border/40">
        <div className="absolute inset-0 z-0">
          <img src={stadiumBg} alt="Stadium" className="w-full h-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
        </div>

        <div className="relative z-10 container mx-auto px-4 pb-8">
          <div className="flex justify-between items-start mb-6">
            <div className="flex gap-4 items-center">
              <Link href="/" className="text-muted-foreground hover:text-white">
                <ArrowLeft size={20} />
              </Link>
              <div className="flex gap-2 items-center text-muted-foreground text-sm font-medium tracking-wide uppercase">
                {match.status === "live" ? (
                  <Badge variant="outline" className="border-accent text-accent bg-accent/10 rounded-sm px-2 py-0.5 animate-pulse">Live</Badge>
                ) : (
                  <Badge variant="secondary">{match.status}</Badge>
                )}
                <span>{match.matchType} • {match.overs} overs</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-end gap-8">
            <div className="space-y-4 flex-1">
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <div className="text-4xl md:text-6xl font-display font-bold tracking-tight text-white">{homeTeam?.shortName || "TBD"}</div>
                </div>
                <div className="text-muted-foreground font-display text-2xl font-light">vs</div>
                <div className="text-center opacity-60">
                  <div className="text-4xl md:text-6xl font-display font-bold tracking-tight text-white">{awayTeam?.shortName || "TBD"}</div>
                </div>
              </div>
              
              {currentInnings && (
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground uppercase tracking-widest">{battingTeam?.name || "Unknown"} INNINGS</div>
                  <div className="flex items-baseline gap-4">
                    <h1 className="text-6xl md:text-8xl font-display font-bold tabular-nums leading-none">
                      {currentInnings.runs}<span className="text-muted-foreground">/</span>{currentInnings.wickets}
                    </h1>
                    <div className="text-xl md:text-2xl text-muted-foreground font-light tabular-nums">
                      Overs {currentOver}
                    </div>
                  </div>
                </div>
              )}

              {!currentInnings && (
                <div className="text-2xl text-muted-foreground">Match not yet started</div>
              )}
            </div>

            {currentInnings && (
              <div className="w-full md:w-auto flex flex-col items-end gap-2">
                <div className="flex items-center gap-4 text-sm font-medium">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-card/50 rounded-full border border-white/5 backdrop-blur-sm">
                    <TrendingUp size={14} className="text-accent" />
                    <span className="text-muted-foreground">CRR</span>
                    <span className="text-white">{runRate}</span>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground mt-2 text-right">
                  {match.venue}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 -mt-6 relative z-20">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Scorecard Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Batsmen Card */}
            {striker && nonStriker && (
              <Card className="bg-card border-white/5 shadow-2xl overflow-hidden backdrop-blur-sm">
                <div className="p-0">
                  <div className="grid grid-cols-12 text-xs text-muted-foreground font-medium uppercase tracking-wider border-b border-white/5 bg-white/5">
                    <div className="col-span-5 p-3 pl-6">Batter</div>
                    <div className="col-span-2 p-3 text-center">R</div>
                    <div className="col-span-2 p-3 text-center">B</div>
                    <div className="col-span-1 p-3 text-center">4s</div>
                    <div className="col-span-1 p-3 text-center">6s</div>
                    <div className="col-span-1 p-3 text-center">SR</div>
                  </div>
                  {[{ player: striker, perf: strikerPerf, onStrike: true }, { player: nonStriker, perf: nonStrikerPerf, onStrike: false }].map(({ player, perf, onStrike }) => (
                    <div key={player.id} className={`grid grid-cols-12 items-center py-4 border-b border-white/5 transition-colors ${onStrike ? 'bg-accent/5' : ''}`}>
                      <div className="col-span-5 pl-6 font-display text-lg flex items-center gap-2">
                        {onStrike && <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />}
                        <span className={onStrike ? 'text-white' : 'text-muted-foreground'}>{player.name}</span>
                        {onStrike && <span className="text-accent text-xs font-sans font-bold ml-1">*</span>}
                      </div>
                      <div className="col-span-2 text-center font-bold text-xl tabular-nums text-white">{perf?.runs || 0}</div>
                      <div className="col-span-2 text-center text-muted-foreground tabular-nums">{perf?.balls || 0}</div>
                      <div className="col-span-1 text-center text-muted-foreground tabular-nums">{perf?.fours || 0}</div>
                      <div className="col-span-1 text-center text-muted-foreground tabular-nums">{perf?.sixes || 0}</div>
                      <div className="col-span-1 text-center text-muted-foreground tabular-nums text-sm">
                        {perf && perf.balls > 0 ? ((perf.runs / perf.balls) * 100).toFixed(1) : "0.0"}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Bowler Card */}
            {currentBowler && bowlerPerf && (
              <Card className="bg-card border-white/5 shadow-lg">
                <div className="grid grid-cols-12 text-xs text-muted-foreground font-medium uppercase tracking-wider border-b border-white/5 bg-white/5">
                  <div className="col-span-5 p-3 pl-6">Bowler</div>
                  <div className="col-span-2 p-3 text-center">O</div>
                  <div className="col-span-1 p-3 text-center">M</div>
                  <div className="col-span-2 p-3 text-center">R</div>
                  <div className="col-span-1 p-3 text-center">W</div>
                  <div className="col-span-1 p-3 text-center">ECO</div>
                </div>
                <div className="grid grid-cols-12 items-center py-4">
                  <div className="col-span-5 pl-6 font-display text-lg text-white">{currentBowler.name}</div>
                  <div className="col-span-2 text-center text-muted-foreground tabular-nums">
                    {Math.floor(bowlerPerf.balls / 6)}.{bowlerPerf.balls % 6}
                  </div>
                  <div className="col-span-1 text-center text-muted-foreground tabular-nums">{bowlerPerf.maidens}</div>
                  <div className="col-span-2 text-center text-muted-foreground tabular-nums">{bowlerPerf.runs}</div>
                  <div className="col-span-1 text-center font-bold text-white tabular-nums">{bowlerPerf.wickets}</div>
                  <div className="col-span-1 text-center text-muted-foreground tabular-nums text-sm">
                    {bowlerPerf.balls > 0 ? (bowlerPerf.runs / (bowlerPerf.balls / 6)).toFixed(1) : "0.0"}
                  </div>
                </div>
              </Card>
            )}

            {/* Recent Balls */}
            {recentBalls.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-2">Recent Balls</h3>
                <div className="flex gap-2 overflow-hidden mb-4">
                  <AnimatePresence initial={false}>
                    {recentBalls.slice(0, 6).reverse().map((ball) => (
                      <motion.div 
                        key={ball.id}
                        initial={{ opacity: 0, x: -20, scale: 0.8 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        className={`
                          flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border
                          ${ball.isBoundary ? 'bg-accent text-white border-accent' : ''}
                          ${ball.isWicket ? 'bg-destructive text-white border-destructive' : ''}
                          ${ball.extraType ? 'bg-yellow-500/20 text-yellow-500 border-yellow-500' : ''}
                          ${!ball.isBoundary && !ball.isWicket && !ball.extraType ? 'bg-secondary text-foreground border-white/10' : ''}
                        `}
                      >
                        {ball.isWicket ? 'W' : ball.extraType ? (ball.extraType === 'wide' ? 'Wd' : 'Nb') : ball.runs}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                <div className="space-y-2">
                  {recentBalls.slice(0, 3).map((ball) => (
                    <div key={ball.id} className="flex gap-4 p-3 rounded-lg bg-card/50 border border-white/5">
                      <div className="font-mono text-sm text-muted-foreground w-12 pt-0.5">{ball.overNumber}.{ball.ballNumber}</div>
                      <div className="flex-1">
                        <div className="text-sm text-white/90">{ball.commentary || "No commentary"}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            <Tabs defaultValue="info" className="w-full">
              <TabsList className="w-full bg-card border border-white/5 text-muted-foreground p-1">
                <TabsTrigger value="info" className="flex-1 data-[state=active]:bg-secondary data-[state=active]:text-white">Match Info</TabsTrigger>
                <TabsTrigger value="scorecard" className="flex-1 data-[state=active]:bg-secondary data-[state=active]:text-white">Full Scorecard</TabsTrigger>
              </TabsList>
              <TabsContent value="info" className="mt-4 space-y-4">
                <Card className="p-4 bg-card border-white/5 space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="text-accent mt-1" size={18} />
                    <div>
                      <div className="text-sm font-medium text-white">{match.venue}</div>
                      <div className="text-xs text-muted-foreground">{match.matchType} Match</div>
                    </div>
                  </div>
                  <Separator className="bg-white/5" />
                  <div className="flex items-start gap-3">
                    <Radio className={`mt-1 ${match.status === 'live' ? 'text-destructive animate-pulse' : 'text-muted-foreground'}`} size={18} />
                    <div>
                      <div className="text-sm font-medium text-white">
                        {match.status === 'live' ? 'Live Now' : match.status === 'upcoming' ? 'Upcoming' : 'Completed'}
                      </div>
                      <div className="text-xs text-muted-foreground">{match.overs} overs per side</div>
                    </div>
                  </div>
                </Card>
              </TabsContent>
              <TabsContent value="scorecard" className="mt-4">
                <Card className="p-4 bg-card border-white/5">
                  <div className="text-sm text-muted-foreground">
                    {battingPerfs.length > 0 ? (
                      <div className="space-y-2">
                        {battingPerfs.map(perf => {
                          const player = allPlayers.find(p => p.id === perf.playerId);
                          return (
                            <div key={perf.id} className="flex justify-between">
                              <span>{player?.name || "Unknown"}</span>
                              <span className="font-mono">{perf.runs} ({perf.balls})</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      "No batting data yet"
                    )}
                  </div>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
