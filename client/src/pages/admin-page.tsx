import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Team, Player, Match } from "@shared/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { Plus, Users, Trophy, Calendar, LogOut, ArrowLeft, Trash2, Edit2, Play } from "lucide-react";

export default function AdminPage() {
  const { user, logoutMutation } = useAuth();
  const { toast } = useToast();

  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: players = [] } = useQuery<Player[]>({ queryKey: ["/api/players"] });
  const { data: matches = [] } = useQuery<Match[]>({ queryKey: ["/api/matches"] });

  const [teamForm, setTeamForm] = useState({ name: "", shortName: "", color: "#000000" });
  const [playerForm, setPlayerForm] = useState({ name: "", teamId: "", battingStyle: "right-handed", bowlingStyle: "right-arm medium" });
  const [matchForm, setMatchForm] = useState({ homeTeamId: "", awayTeamId: "", venue: "", matchType: "T20", overs: 20 });

  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [playerDialogOpen, setPlayerDialogOpen] = useState(false);
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);

  const createTeamMutation = useMutation({
    mutationFn: async (data: typeof teamForm) => {
      const res = await apiRequest("POST", "/api/teams", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams"] });
      setTeamDialogOpen(false);
      setTeamForm({ name: "", shortName: "", color: "#000000" });
      toast({ title: "Team created successfully" });
    },
  });

  const createPlayerMutation = useMutation({
    mutationFn: async (data: typeof playerForm) => {
      const res = await apiRequest("POST", "/api/players", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/players"] });
      setPlayerDialogOpen(false);
      setPlayerForm({ name: "", teamId: "", battingStyle: "right-handed", bowlingStyle: "right-arm medium" });
      toast({ title: "Player created successfully" });
    },
  });

  const createMatchMutation = useMutation({
    mutationFn: async (data: typeof matchForm) => {
      const res = await apiRequest("POST", "/api/matches", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/matches"] });
      setMatchDialogOpen(false);
      setMatchForm({ homeTeamId: "", awayTeamId: "", venue: "", matchType: "T20", overs: 20 });
      toast({ title: "Match created successfully" });
    },
  });

  const deleteTeamMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/teams/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams"] });
      toast({ title: "Team deleted" });
    },
  });

  const deletePlayerMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/players/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/players"] });
      toast({ title: "Player deleted" });
    },
  });

  const deleteMatchMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/matches/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/matches"] });
      toast({ title: "Match deleted" });
    },
  });

  const startMatchMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("PATCH", `/api/matches/${id}`, { status: "live" });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/matches"] });
      toast({ title: "Match started" });
    },
  });

  const getTeamName = (id: string) => teams.find(t => t.id === id)?.name || "Unknown";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-white/10 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-muted-foreground hover:text-white">
              <ArrowLeft size={20} />
            </Link>
            <h1 className="text-xl font-display font-bold">Admin Panel</h1>
            <Badge variant="outline" className="border-accent text-accent">
              {user?.role}
            </Badge>
          </div>
          <Button variant="ghost" size="sm" onClick={() => logoutMutation.mutate()} data-testid="button-logout">
            <LogOut size={16} className="mr-2" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="matches" className="space-y-6">
          <TabsList className="bg-card border border-white/10">
            <TabsTrigger value="matches" className="gap-2">
              <Calendar size={16} />
              Matches
            </TabsTrigger>
            <TabsTrigger value="teams" className="gap-2">
              <Trophy size={16} />
              Teams
            </TabsTrigger>
            <TabsTrigger value="players" className="gap-2">
              <Users size={16} />
              Players
            </TabsTrigger>
          </TabsList>

          <TabsContent value="matches" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-display font-bold">Matches</h2>
              <Dialog open={matchDialogOpen} onOpenChange={setMatchDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-create-match">
                    <Plus size={16} className="mr-2" />
                    New Match
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-white/10">
                  <DialogHeader>
                    <DialogTitle>Create Match</DialogTitle>
                    <DialogDescription>Schedule a new cricket match</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={(e) => { e.preventDefault(); createMatchMutation.mutate(matchForm); }} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Home Team</Label>
                        <Select value={matchForm.homeTeamId} onValueChange={(v) => setMatchForm({ ...matchForm, homeTeamId: v })}>
                          <SelectTrigger data-testid="select-home-team"><SelectValue placeholder="Select team" /></SelectTrigger>
                          <SelectContent>
                            {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Away Team</Label>
                        <Select value={matchForm.awayTeamId} onValueChange={(v) => setMatchForm({ ...matchForm, awayTeamId: v })}>
                          <SelectTrigger data-testid="select-away-team"><SelectValue placeholder="Select team" /></SelectTrigger>
                          <SelectContent>
                            {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Venue</Label>
                      <Input data-testid="input-venue" value={matchForm.venue} onChange={(e) => setMatchForm({ ...matchForm, venue: e.target.value })} placeholder="e.g. Eden Park, Auckland" required />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Match Type</Label>
                        <Select value={matchForm.matchType} onValueChange={(v) => setMatchForm({ ...matchForm, matchType: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="T20">T20</SelectItem>
                            <SelectItem value="ODI">ODI (50 overs)</SelectItem>
                            <SelectItem value="T10">T10</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Overs</Label>
                        <Input type="number" value={matchForm.overs} onChange={(e) => setMatchForm({ ...matchForm, overs: parseInt(e.target.value) })} />
                      </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={createMatchMutation.isPending} data-testid="button-submit-match">
                      Create Match
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4">
              {matches.length === 0 ? (
                <Card className="bg-card/50 border-white/5 p-8 text-center text-muted-foreground">
                  No matches scheduled. Create your first match to get started.
                </Card>
              ) : (
                matches.map((match) => (
                  <Card key={match.id} className="bg-card border-white/10" data-testid={`card-match-${match.id}`}>
                    <CardContent className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Badge variant={match.status === "live" ? "default" : "secondary"} className={match.status === "live" ? "bg-accent" : ""}>
                          {match.status}
                        </Badge>
                        <div>
                          <div className="font-display text-lg font-bold">
                            {getTeamName(match.homeTeamId)} vs {getTeamName(match.awayTeamId)}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {match.venue} • {match.matchType} ({match.overs} overs)
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {match.status === "upcoming" && (
                          <Button size="sm" variant="outline" onClick={() => startMatchMutation.mutate(match.id)} data-testid={`button-start-match-${match.id}`}>
                            <Play size={14} className="mr-1" /> Start
                          </Button>
                        )}
                        {match.status === "live" && (
                          <Link href={`/score/${match.id}`}>
                            <Button size="sm" data-testid={`button-score-match-${match.id}`}>
                              Score Match
                            </Button>
                          </Link>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => deleteMatchMutation.mutate(match.id)}>
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="teams" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-display font-bold">Teams</h2>
              <Dialog open={teamDialogOpen} onOpenChange={setTeamDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-create-team">
                    <Plus size={16} className="mr-2" />
                    New Team
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-white/10">
                  <DialogHeader>
                    <DialogTitle>Create Team</DialogTitle>
                    <DialogDescription>Add a new team to your organization</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={(e) => { e.preventDefault(); createTeamMutation.mutate(teamForm); }} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Team Name</Label>
                      <Input data-testid="input-team-name" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} placeholder="e.g. Wellington Firebirds" required />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Short Name</Label>
                        <Input data-testid="input-team-short" value={teamForm.shortName} onChange={(e) => setTeamForm({ ...teamForm, shortName: e.target.value })} placeholder="e.g. WEL" required maxLength={5} />
                      </div>
                      <div className="space-y-2">
                        <Label>Team Color</Label>
                        <Input type="color" value={teamForm.color} onChange={(e) => setTeamForm({ ...teamForm, color: e.target.value })} />
                      </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={createTeamMutation.isPending} data-testid="button-submit-team">
                      Create Team
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map((team) => (
                <Card key={team.id} className="bg-card border-white/10" data-testid={`card-team-${team.id}`}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-sm" style={{ backgroundColor: team.color, color: "#fff" }}>
                        {team.shortName}
                      </div>
                      <div>
                        <div className="font-medium">{team.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {players.filter(p => p.teamId === team.id).length} players
                        </div>
                      </div>
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => deleteTeamMutation.mutate(team.id)}>
                      <Trash2 size={14} />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="players" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-display font-bold">Players</h2>
              <Dialog open={playerDialogOpen} onOpenChange={setPlayerDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-create-player">
                    <Plus size={16} className="mr-2" />
                    New Player
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-white/10">
                  <DialogHeader>
                    <DialogTitle>Add Player</DialogTitle>
                    <DialogDescription>Add a new player to a team</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={(e) => { e.preventDefault(); createPlayerMutation.mutate(playerForm); }} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Player Name</Label>
                      <Input data-testid="input-player-name" value={playerForm.name} onChange={(e) => setPlayerForm({ ...playerForm, name: e.target.value })} placeholder="e.g. Kane Williamson" required />
                    </div>
                    <div className="space-y-2">
                      <Label>Team</Label>
                      <Select value={playerForm.teamId} onValueChange={(v) => setPlayerForm({ ...playerForm, teamId: v })}>
                        <SelectTrigger data-testid="select-player-team"><SelectValue placeholder="Select team" /></SelectTrigger>
                        <SelectContent>
                          {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Batting Style</Label>
                        <Select value={playerForm.battingStyle} onValueChange={(v) => setPlayerForm({ ...playerForm, battingStyle: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="right-handed">Right-handed</SelectItem>
                            <SelectItem value="left-handed">Left-handed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Bowling Style</Label>
                        <Select value={playerForm.bowlingStyle} onValueChange={(v) => setPlayerForm({ ...playerForm, bowlingStyle: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="right-arm fast">Right-arm fast</SelectItem>
                            <SelectItem value="right-arm medium">Right-arm medium</SelectItem>
                            <SelectItem value="right-arm off-spin">Right-arm off-spin</SelectItem>
                            <SelectItem value="right-arm leg-spin">Right-arm leg-spin</SelectItem>
                            <SelectItem value="left-arm fast">Left-arm fast</SelectItem>
                            <SelectItem value="left-arm medium">Left-arm medium</SelectItem>
                            <SelectItem value="left-arm spin">Left-arm spin</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={createPlayerMutation.isPending} data-testid="button-submit-player">
                      Add Player
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {players.map((player) => (
                <Card key={player.id} className="bg-card border-white/10" data-testid={`card-player-${player.id}`}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <div className="font-medium">{player.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {getTeamName(player.teamId)} • {player.battingStyle}
                      </div>
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => deletePlayerMutation.mutate(player.id)}>
                      <Trash2 size={14} />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
