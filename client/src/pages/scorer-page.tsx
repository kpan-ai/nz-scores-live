import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Match, Team, Player, Innings, BattingPerformance, BowlingPerformance, Ball, LiveState } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useParams, Link } from "wouter";
import { ArrowLeft, RotateCcw, AlertTriangle } from "lucide-react";

export default function ScorerPage() {
  const { id: matchId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: match } = useQuery<Match>({ queryKey: ["/api/matches", matchId] });
  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: allPlayers = [] } = useQuery<Player[]>({ queryKey: ["/api/players"] });
  const { data: inningsList = [], refetch: refetchInnings } = useQuery<Innings[]>({ 
    queryKey: ["/api/matches", matchId, "innings"],
    enabled: !!matchId,
  });
  const { data: liveState, refetch: refetchLive } = useQuery<LiveState>({ 
    queryKey: ["/api/matches", matchId, "live"],
    enabled: !!matchId,
  });

  const currentInnings = inningsList.find(i => i.id === liveState?.currentInningsId);
  
  const { data: recentBalls = [], refetch: refetchBalls } = useQuery<Ball[]>({ 
    queryKey: ["/api/innings", currentInnings?.id, "recent"],
    enabled: !!currentInnings?.id,
  });

  const { data: battingPerfs = [], refetch: refetchBatting } = useQuery<BattingPerformance[]>({ 
    queryKey: ["/api/innings", currentInnings?.id, "batting"],
    enabled: !!currentInnings?.id,
  });

  const { data: bowlingPerfs = [], refetch: refetchBowling } = useQuery<BowlingPerformance[]>({ 
    queryKey: ["/api/innings", currentInnings?.id, "bowling"],
    enabled: !!currentInnings?.id,
  });

  const [showInningsSetup, setShowInningsSetup] = useState(false);
  const [showBatsmenSetup, setShowBatsmenSetup] = useState(false);
  const [inningsSetup, setInningsSetup] = useState({ battingTeamId: "", bowlingTeamId: "" });
  const [selectedStriker, setSelectedStriker] = useState("");
  const [selectedNonStriker, setSelectedNonStriker] = useState("");
  const [selectedBowler, setSelectedBowler] = useState("");

  const homeTeam = teams.find(t => t.id === match?.homeTeamId);
  const awayTeam = teams.find(t => t.id === match?.awayTeamId);
  
  const battingTeamPlayers = allPlayers.filter(p => p.teamId === currentInnings?.battingTeamId);
  const bowlingTeamPlayers = allPlayers.filter(p => p.teamId === currentInnings?.bowlingTeamId);

  const striker = allPlayers.find(p => p.id === liveState?.striker);
  const nonStriker = allPlayers.find(p => p.id === liveState?.nonStriker);
  const currentBowler = allPlayers.find(p => p.id === liveState?.currentBowler);

  const strikerPerf = battingPerfs.find(p => p.playerId === striker?.id);
  const nonStrikerPerf = battingPerfs.find(p => p.playerId === nonStriker?.id);
  const bowlerPerf = bowlingPerfs.find(p => p.playerId === currentBowler?.id);

  // Create innings
  const createInningsMutation = useMutation({
    mutationFn: async (data: { battingTeamId: string; bowlingTeamId: string }) => {
      const res = await apiRequest("POST", `/api/matches/${matchId}/innings`, {
        ...data,
        inningsNumber: inningsList.length + 1,
      });
      return res.json();
    },
    onSuccess: () => {
      refetchInnings();
      refetchLive();
      setShowInningsSetup(false);
      setShowBatsmenSetup(true);
    },
  });

  // Set batsmen and bowler
  const updateLiveStateMutation = useMutation({
    mutationFn: async (data: Partial<LiveState>) => {
      const res = await apiRequest("PATCH", `/api/matches/${matchId}/live`, data);
      return res.json();
    },
    onSuccess: () => {
      refetchLive();
    },
  });

  // Create batting performance
  const createBattingPerfMutation = useMutation({
    mutationFn: async (data: { playerId: string; battingOrder: number }) => {
      const res = await apiRequest("POST", `/api/innings/${currentInnings?.id}/batting`, data);
      return res.json();
    },
    onSuccess: () => refetchBatting(),
  });

  // Create bowling performance
  const createBowlingPerfMutation = useMutation({
    mutationFn: async (data: { playerId: string }) => {
      const res = await apiRequest("POST", `/api/innings/${currentInnings?.id}/bowling`, data);
      return res.json();
    },
    onSuccess: () => refetchBowling(),
  });

  // Record a ball
  const recordBallMutation = useMutation({
    mutationFn: async (ballData: {
      runs: number;
      extras?: number;
      extraType?: string;
      isWicket?: boolean;
      wicketType?: string;
      isBoundary?: boolean;
      commentary?: string;
    }) => {
      if (!currentInnings || !striker || !currentBowler) return;
      
      const res = await apiRequest("POST", `/api/innings/${currentInnings.id}/balls`, {
        overNumber: currentInnings.overs,
        ballNumber: currentInnings.balls + 1,
        batsmanId: striker.id,
        bowlerId: currentBowler.id,
        ...ballData,
      });
      return res.json();
    },
    onSuccess: async (ball) => {
      await Promise.all([
        refetchInnings(),
        refetchBalls(),
        refetchBatting(),
        refetchBowling(),
      ]);
      
      // Update batsman stats
      if (strikerPerf && ball) {
        await apiRequest("PATCH", `/api/batting/${strikerPerf.id}`, {
          runs: strikerPerf.runs + ball.runs,
          balls: strikerPerf.balls + 1,
          fours: strikerPerf.fours + (ball.runs === 4 ? 1 : 0),
          sixes: strikerPerf.sixes + (ball.runs === 6 ? 1 : 0),
          isOut: ball.isWicket,
          dismissalType: ball.wicketType,
        });
      }
      
      // Update bowler stats
      if (bowlerPerf && ball) {
        const isLegal = !ball.extraType || (ball.extraType !== 'wide' && ball.extraType !== 'no-ball');
        await apiRequest("PATCH", `/api/bowling/${bowlerPerf.id}`, {
          runs: bowlerPerf.runs + ball.runs + (ball.extras || 0),
          wickets: bowlerPerf.wickets + (ball.isWicket ? 1 : 0),
          balls: bowlerPerf.balls + (isLegal ? 1 : 0),
          overs: Math.floor((bowlerPerf.balls + (isLegal ? 1 : 0)) / 6),
          wides: bowlerPerf.wides + (ball.extraType === 'wide' ? 1 : 0),
          noBalls: bowlerPerf.noBalls + (ball.extraType === 'no-ball' ? 1 : 0),
        });
      }
      
      // Rotate strike for odd runs or end of over
      if (ball && (ball.runs % 2 !== 0)) {
        await updateLiveStateMutation.mutateAsync({
          striker: liveState?.nonStriker,
          nonStriker: liveState?.striker,
        });
      }
      
      await refetchBatting();
      await refetchBowling();
    },
  });

  const handleSetupBatsmen = async () => {
    if (!selectedStriker || !selectedNonStriker || !selectedBowler) return;
    
    // Create batting performances
    await createBattingPerfMutation.mutateAsync({ playerId: selectedStriker, battingOrder: 1 });
    await createBattingPerfMutation.mutateAsync({ playerId: selectedNonStriker, battingOrder: 2 });
    
    // Create bowling performance
    await createBowlingPerfMutation.mutateAsync({ playerId: selectedBowler });
    
    // Update live state
    await updateLiveStateMutation.mutateAsync({
      striker: selectedStriker,
      nonStriker: selectedNonStriker,
      currentBowler: selectedBowler,
    });
    
    setShowBatsmenSetup(false);
  };

  const swapStrike = () => {
    updateLiveStateMutation.mutate({
      striker: liveState?.nonStriker,
      nonStriker: liveState?.striker,
    });
  };

  // Show setup dialogs if needed
  useEffect(() => {
    if (!currentInnings && inningsList.length === 0 && match?.status === "live") {
      setShowInningsSetup(true);
    }
  }, [currentInnings, inningsList, match]);

  useEffect(() => {
    if (currentInnings && !liveState?.striker) {
      setShowBatsmenSetup(true);
    }
  }, [currentInnings, liveState]);

  if (!match) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const currentOver = `${currentInnings?.overs || 0}.${currentInnings?.balls || 0}`;

  return (
    <div className="min-h-screen bg-background pb-8">
      {/* Header */}
      <header className="border-b border-white/10 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-muted-foreground hover:text-white">
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-lg font-display font-bold">
                {homeTeam?.shortName} vs {awayTeam?.shortName}
              </h1>
              <div className="text-xs text-muted-foreground">{match.venue}</div>
            </div>
          </div>
          <Badge className="bg-accent">SCORING</Badge>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* Score Display */}
        <Card className="bg-card border-white/10">
          <CardContent className="p-6 text-center">
            <div className="text-sm text-muted-foreground uppercase tracking-wider mb-2">
              {currentInnings ? teams.find(t => t.id === currentInnings.battingTeamId)?.name : "No innings"} Innings
            </div>
            <div className="text-6xl font-display font-bold tabular-nums">
              {currentInnings?.runs || 0}<span className="text-muted-foreground">/</span>{currentInnings?.wickets || 0}
            </div>
            <div className="text-xl text-muted-foreground mt-2">
              Overs: {currentOver}
            </div>
          </CardContent>
        </Card>

        {/* Current Batsmen */}
        {striker && nonStriker && (
          <div className="grid grid-cols-2 gap-4">
            <Card className={`border-white/10 ${liveState?.striker === striker.id ? 'bg-accent/10 border-accent/50' : 'bg-card'}`}>
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground mb-1">Striker</div>
                <div className="font-display font-bold">{striker.name}</div>
                <div className="text-2xl font-bold tabular-nums mt-2">
                  {strikerPerf?.runs || 0} <span className="text-sm text-muted-foreground">({strikerPerf?.balls || 0})</span>
                </div>
              </CardContent>
            </Card>
            <Card className={`border-white/10 ${liveState?.nonStriker === nonStriker.id ? 'bg-accent/10 border-accent/50' : 'bg-card'}`}>
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground mb-1">Non-Striker</div>
                <div className="font-display font-bold">{nonStriker.name}</div>
                <div className="text-2xl font-bold tabular-nums mt-2">
                  {nonStrikerPerf?.runs || 0} <span className="text-sm text-muted-foreground">({nonStrikerPerf?.balls || 0})</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Current Bowler */}
        {currentBowler && (
          <Card className="bg-card border-white/10">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Bowler</div>
                <div className="font-display font-bold">{currentBowler.name}</div>
              </div>
              <div className="text-right">
                <div className="font-bold tabular-nums">
                  {bowlerPerf?.wickets || 0}-{bowlerPerf?.runs || 0}
                </div>
                <div className="text-sm text-muted-foreground">
                  {Math.floor((bowlerPerf?.balls || 0) / 6)}.{(bowlerPerf?.balls || 0) % 6} overs
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recent Balls */}
        <div className="flex gap-2 justify-center overflow-x-auto py-2">
          {recentBalls.slice(0, 6).reverse().map((ball) => (
            <div 
              key={ball.id}
              className={`
                w-12 h-12 rounded-full flex items-center justify-center font-bold border
                ${ball.isBoundary ? 'bg-accent text-white border-accent' : ''}
                ${ball.isWicket ? 'bg-destructive text-white border-destructive' : ''}
                ${ball.extraType ? 'bg-yellow-500/20 text-yellow-500 border-yellow-500' : ''}
                ${!ball.isBoundary && !ball.isWicket && !ball.extraType ? 'bg-secondary border-white/10' : ''}
              `}
            >
              {ball.isWicket ? 'W' : ball.extraType ? (ball.extraType === 'wide' ? 'Wd' : 'Nb') : ball.runs}
            </div>
          ))}
        </div>

        {/* Scoring Buttons */}
        {striker && currentBowler && (
          <div className="space-y-4">
            {/* Run buttons */}
            <div className="grid grid-cols-7 gap-2">
              {[0, 1, 2, 3, 4, 5, 6].map((runs) => (
                <Button
                  key={runs}
                  variant={runs === 4 || runs === 6 ? "default" : "outline"}
                  className={`h-16 text-xl font-bold ${runs === 4 || runs === 6 ? 'bg-accent hover:bg-accent/80' : ''}`}
                  onClick={() => recordBallMutation.mutate({ 
                    runs, 
                    isBoundary: runs === 4 || runs === 6,
                    commentary: runs === 0 ? "Dot ball" : runs === 4 ? "FOUR!" : runs === 6 ? "SIX!" : `${runs} run(s)`
                  })}
                  disabled={recordBallMutation.isPending}
                  data-testid={`button-runs-${runs}`}
                >
                  {runs}
                </Button>
              ))}
            </div>

            {/* Extras and Wicket */}
            <div className="grid grid-cols-4 gap-2">
              <Button
                variant="outline"
                className="h-12 border-yellow-500/50 text-yellow-500"
                onClick={() => recordBallMutation.mutate({ runs: 0, extras: 1, extraType: 'wide', commentary: "Wide ball" })}
                disabled={recordBallMutation.isPending}
                data-testid="button-wide"
              >
                Wide
              </Button>
              <Button
                variant="outline"
                className="h-12 border-yellow-500/50 text-yellow-500"
                onClick={() => recordBallMutation.mutate({ runs: 0, extras: 1, extraType: 'no-ball', commentary: "No ball" })}
                disabled={recordBallMutation.isPending}
                data-testid="button-noball"
              >
                No Ball
              </Button>
              <Button
                variant="outline"
                className="h-12"
                onClick={() => recordBallMutation.mutate({ runs: 0, extras: 1, extraType: 'bye', commentary: "Bye" })}
                disabled={recordBallMutation.isPending}
                data-testid="button-bye"
              >
                Bye
              </Button>
              <Button
                variant="outline"
                className="h-12"
                onClick={() => recordBallMutation.mutate({ runs: 0, extras: 1, extraType: 'leg-bye', commentary: "Leg bye" })}
                disabled={recordBallMutation.isPending}
                data-testid="button-legbye"
              >
                Leg Bye
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="destructive"
                className="h-14 text-lg font-bold"
                onClick={() => recordBallMutation.mutate({ runs: 0, isWicket: true, wicketType: 'bowled', commentary: "OUT! Bowled!" })}
                disabled={recordBallMutation.isPending}
                data-testid="button-wicket"
              >
                <AlertTriangle className="mr-2" size={20} />
                Wicket
              </Button>
              <Button
                variant="outline"
                className="h-14"
                onClick={swapStrike}
                data-testid="button-swap"
              >
                <RotateCcw className="mr-2" size={20} />
                Swap Strike
              </Button>
            </div>
          </div>
        )}
      </main>

      {/* Innings Setup Dialog */}
      <Dialog open={showInningsSetup} onOpenChange={setShowInningsSetup}>
        <DialogContent className="bg-card border-white/10">
          <DialogHeader>
            <DialogTitle>Start Innings</DialogTitle>
            <DialogDescription>Select which team is batting first</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Batting Team</label>
              <Select value={inningsSetup.battingTeamId} onValueChange={(v) => {
                setInningsSetup({ 
                  battingTeamId: v, 
                  bowlingTeamId: v === match.homeTeamId ? match.awayTeamId : match.homeTeamId 
                });
              }}>
                <SelectTrigger><SelectValue placeholder="Select batting team" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={match.homeTeamId}>{homeTeam?.name}</SelectItem>
                  <SelectItem value={match.awayTeamId}>{awayTeam?.name}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button 
              className="w-full" 
              onClick={() => createInningsMutation.mutate(inningsSetup)}
              disabled={!inningsSetup.battingTeamId || createInningsMutation.isPending}
            >
              Start Innings
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Batsmen Setup Dialog */}
      <Dialog open={showBatsmenSetup} onOpenChange={setShowBatsmenSetup}>
        <DialogContent className="bg-card border-white/10">
          <DialogHeader>
            <DialogTitle>Select Opening Players</DialogTitle>
            <DialogDescription>Choose the opening batsmen and bowler</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Striker</label>
              <Select value={selectedStriker} onValueChange={setSelectedStriker}>
                <SelectTrigger><SelectValue placeholder="Select striker" /></SelectTrigger>
                <SelectContent>
                  {battingTeamPlayers.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Non-Striker</label>
              <Select value={selectedNonStriker} onValueChange={setSelectedNonStriker}>
                <SelectTrigger><SelectValue placeholder="Select non-striker" /></SelectTrigger>
                <SelectContent>
                  {battingTeamPlayers.filter(p => p.id !== selectedStriker).map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Opening Bowler</label>
              <Select value={selectedBowler} onValueChange={setSelectedBowler}>
                <SelectTrigger><SelectValue placeholder="Select bowler" /></SelectTrigger>
                <SelectContent>
                  {bowlingTeamPlayers.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button 
              className="w-full" 
              onClick={handleSetupBatsmen}
              disabled={!selectedStriker || !selectedNonStriker || !selectedBowler}
            >
              Start Scoring
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
