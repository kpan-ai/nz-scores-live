import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Match, Team } from "@shared/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { Settings, LogIn, Play, Eye, Calendar, Trophy } from "lucide-react";
import stadiumBg from "@assets/generated_images/dark_abstract_cricket_stadium_night_atmosphere.png";

export default function HomePage() {
  const { user, logoutMutation } = useAuth();

  const { data: matches = [] } = useQuery<Match[]>({ queryKey: ["/api/matches"] });
  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });

  const liveMatches = matches.filter(m => m.status === "live");
  const upcomingMatches = matches.filter(m => m.status === "upcoming");
  const completedMatches = matches.filter(m => m.status === "completed");

  const getTeamName = (id: string) => teams.find(t => t.id === id)?.name || "TBD";
  const getTeamShort = (id: string) => teams.find(t => t.id === id)?.shortName || "TBD";

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Header */}
      <div className="relative h-[50vh] min-h-[400px] flex flex-col justify-end overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img src={stadiumBg} alt="Stadium" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/30" />
        </div>
        
        <div className="relative z-10 container mx-auto px-4 pb-12">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight">NZ Cricket</h1>
              <p className="text-xl text-muted-foreground mt-2">Live Scoring System</p>
            </div>
            <div className="flex gap-2">
              {user ? (
                <>
                  {(user.role === "admin" || user.role === "scorer") && (
                    <Link href="/admin">
                      <Button variant="outline" className="gap-2" data-testid="button-admin">
                        <Settings size={16} />
                        {user.role === "admin" ? "Admin" : "Scorer"} Panel
                      </Button>
                    </Link>
                  )}
                  <Button variant="ghost" onClick={() => logoutMutation.mutate()} data-testid="button-logout">
                    Logout
                  </Button>
                </>
              ) : (
                <Link href="/auth">
                  <Button className="gap-2" data-testid="button-login">
                    <LogIn size={16} />
                    Sign In
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Live Match Highlight */}
          {liveMatches.length > 0 && (
            <Link href={`/match/${liveMatches[0].id}`}>
              <Card className="bg-card/80 backdrop-blur-sm border-accent/50 hover:border-accent transition-colors cursor-pointer" data-testid="card-live-match">
                <CardContent className="p-6 flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <Badge className="bg-accent animate-pulse">LIVE</Badge>
                    <div className="font-display text-2xl font-bold">
                      {getTeamShort(liveMatches[0].homeTeamId)} vs {getTeamShort(liveMatches[0].awayTeamId)}
                    </div>
                    <div className="text-muted-foreground">{liveMatches[0].venue}</div>
                  </div>
                  <Button variant="ghost" className="gap-2">
                    <Eye size={16} />
                    Watch Live
                  </Button>
                </CardContent>
              </Card>
            </Link>
          )}
        </div>
      </div>

      <main className="container mx-auto px-4 py-12 space-y-12">
        {/* Live Matches */}
        {liveMatches.length > 1 && (
          <section>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-3 h-3 rounded-full bg-accent animate-pulse" />
              <h2 className="text-2xl font-display font-bold">Live Matches</h2>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {liveMatches.slice(1).map(match => (
                <Link key={match.id} href={`/match/${match.id}`}>
                  <Card className="bg-card border-white/10 hover:border-accent/50 transition-colors cursor-pointer h-full" data-testid={`card-match-${match.id}`}>
                    <CardContent className="p-5">
                      <Badge className="bg-accent mb-3">LIVE</Badge>
                      <div className="font-display text-xl font-bold mb-2">
                        {getTeamName(match.homeTeamId)} vs {getTeamName(match.awayTeamId)}
                      </div>
                      <div className="text-sm text-muted-foreground">{match.venue}</div>
                      <div className="text-xs text-muted-foreground mt-1">{match.matchType} • {match.overs} overs</div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Upcoming Matches */}
        {upcomingMatches.length > 0 && (
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Calendar className="text-muted-foreground" size={20} />
              <h2 className="text-2xl font-display font-bold">Upcoming Matches</h2>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingMatches.map(match => (
                <Card key={match.id} className="bg-card border-white/10" data-testid={`card-upcoming-${match.id}`}>
                  <CardContent className="p-5">
                    <Badge variant="secondary" className="mb-3">UPCOMING</Badge>
                    <div className="font-display text-xl font-bold mb-2">
                      {getTeamName(match.homeTeamId)} vs {getTeamName(match.awayTeamId)}
                    </div>
                    <div className="text-sm text-muted-foreground">{match.venue}</div>
                    <div className="text-xs text-muted-foreground mt-1">{match.matchType} • {match.overs} overs</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Completed Matches */}
        {completedMatches.length > 0 && (
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Trophy className="text-muted-foreground" size={20} />
              <h2 className="text-2xl font-display font-bold">Recent Results</h2>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {completedMatches.map(match => (
                <Link key={match.id} href={`/match/${match.id}`}>
                  <Card className="bg-card border-white/10 hover:border-white/20 transition-colors cursor-pointer" data-testid={`card-completed-${match.id}`}>
                    <CardContent className="p-5">
                      <Badge variant="outline" className="mb-3">COMPLETED</Badge>
                      <div className="font-display text-xl font-bold mb-2">
                        {getTeamName(match.homeTeamId)} vs {getTeamName(match.awayTeamId)}
                      </div>
                      <div className="text-sm text-muted-foreground">{match.venue}</div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Empty State */}
        {matches.length === 0 && (
          <div className="text-center py-20">
            <Trophy className="mx-auto mb-4 text-muted-foreground" size={48} />
            <h2 className="text-2xl font-display font-bold mb-2">No Matches Yet</h2>
            <p className="text-muted-foreground mb-6">
              {user?.role === "admin" 
                ? "Head to the admin panel to create your first match."
                : "Check back soon for upcoming matches."}
            </p>
            {user?.role === "admin" && (
              <Link href="/admin">
                <Button>Go to Admin Panel</Button>
              </Link>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 mt-12">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>NZ Cricket Live Scoring System • Built for club and community cricket</p>
        </div>
      </footer>
    </div>
  );
}
