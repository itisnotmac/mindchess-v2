import { useRoomBackground } from '@/hooks/useRoomBackground';
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { storage } from '@/lib/storage';
import { STAGES, MODULES, levelFromXp, checkLesson } from '@/lib/learningPath';
import { GraduationCap, Check, Lock, ArrowRight, Loader2, Star } from 'lucide-react';

const MODULE_ICON = {
  play: '♟', tactics: '♞', openings: '♜', endgames: '♛', library: '♚', analyze: '♗',
};

export default function LearningPath() {
  useRoomBackground('room-library');
  const [profile, setProfile] = useState(null);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const p = storage.getProfile();
    const g = storage.getGames();
    setGames(g);

    // Auto-complete any lessons whose real activity conditions are now met.
    // This runs once on mount — no manual button needed.
    const prevCompleted = new Set(p.lessonsCompleted || []);
    const nextCompleted = new Set(prevCompleted);
    let xpGained = 0;
    for (const stage of STAGES) {
      for (const lesson of stage.lessons) {
        if (!prevCompleted.has(lesson.id) && checkLesson(lesson.id, p, g)) {
          nextCompleted.add(lesson.id);
          xpGained += lesson.xp;
        }
      }
    }
    if (xpGained > 0) {
      const updated = { ...p, lessonsCompleted: [...nextCompleted], xp: (p.xp || 0) + xpGained };
      storage.saveProfile(updated);
      setProfile(updated);
    } else {
      setProfile(p);
    }
    setLoading(false);
  }, []);

  // Derive completed set from verified activity — not from stored flags alone.
  // A lesson is "done" if storage says so OR if the live check passes right now.
  const completed = useMemo(() => {
    if (!profile) return new Set();
    const stored = new Set(profile.lessonsCompleted || []);
    for (const stage of STAGES) {
      for (const lesson of stage.lessons) {
        if (!stored.has(lesson.id) && checkLesson(lesson.id, profile, games)) {
          stored.add(lesson.id);
        }
      }
    }
    return stored;
  }, [profile, games]);

  const totalLessons = useMemo(() => STAGES.reduce((n, s) => n + s.lessons.length, 0), []);
  const doneCount = [...completed].filter(id => STAGES.some(s => s.lessons.some(l => l.id === id))).length;
  const progress = totalLessons ? Math.round((doneCount / totalLessons) * 100) : 0;
  const xp = profile?.xp || 0;
  const { level, title, xpIntoLevel: into, xpNeeded: need, isMax } = levelFromXp(xp);

  const stageComplete = (stage) => stage.lessons.every(l => completed.has(l.id));
  const stageLocked = (idx) => idx > 0 && !stageComplete(STAGES[idx - 1]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full py-32">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-1">
        <GraduationCap className="w-8 h-8 text-primary teal-text-glow" />
        <h1 className="text-3xl font-bold">Learning Path</h1>
      </div>
      <p className="text-sm text-muted-foreground mb-6">
        A guided curriculum from your first game to tournament-ready play. Each lesson sends you to
        the right tool — mark it complete to earn XP and unlock the next stage.
      </p>

      <div className="bg-card border border-border rounded-xl p-5 mb-6 teal-border-glow flex flex-col sm:flex-row items-center gap-6">
        <ProgressRing percent={progress} />
        <div className="flex-1 w-full">
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold text-lg">Level {level} · {title}</span>
            <span className="text-xs text-muted-foreground">{doneCount}/{totalLessons} lessons</span>
          </div>
          <div className="w-full h-2 bg-secondary rounded-full overflow-hidden mb-3">
            <div className="h-full bg-primary transition-all" style={{ width: `${(into / need) * 100}%` }} />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Star className="w-4 h-4 text-[#FFB300]" />
            <span className="font-bold text-primary">{xp} XP</span>
            <span className="text-muted-foreground">· {isMax ? 'Max level!' : `${need - into} XP to level ${level + 1}`}</span>
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {STAGES.map((stage, idx) => {
          const locked = stageLocked(idx);
          const sCount = stage.lessons.filter(l => completed.has(l.id)).length;
          return (
            <div key={stage.id} className={`rounded-xl border ${locked ? 'border-border opacity-60' : 'border-border teal-border-glow'} bg-card overflow-hidden`}>
              <div className="flex items-center justify-between p-4 border-b border-border">
                <div>
                  <h2 className="font-bold text-lg flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-primary/15 text-primary flex items-center justify-center text-sm font-bold">{idx + 1}</span>
                    {stage.title}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1 ml-9">{stage.subtitle}</p>
                </div>
                {locked ? (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground"><Lock className="w-4 h-4" /> Locked</span>
                ) : (
                  <span className="text-xs text-muted-foreground">{sCount}/{stage.lessons.length}</span>
                )}
              </div>
              {!locked && (
                <div className="divide-y divide-border">
                  {stage.lessons.map(lesson => {
                    const done = completed.has(lesson.id);
                    const mod = MODULES[lesson.module];
                    return (
                      <div key={lesson.id} className="p-4 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-secondary/60 flex items-center justify-center text-lg shrink-0" title={mod.label}>
                          {MODULE_ICON[lesson.module]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold">{lesson.title}</h3>
                            <span className={`text-[10px] font-bold uppercase ${mod.color}`}>{mod.label}</span>
                            <span className="ml-auto text-xs text-[#FFB300] font-bold flex items-center gap-0.5"><Star className="w-3 h-3" />{lesson.xp}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{lesson.concept}</p>
                          <p className="text-sm text-foreground/90 mt-1.5">{lesson.task}</p>
                        </div>
                        <div className="flex flex-col items-center gap-2 shrink-0">
                          {done ? (
                            <span className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg font-medium bg-[#39FF14]/15 text-[#39FF14] border border-[#39FF14]/30">
                              <Check className="w-3 h-3" /> Done
                            </span>
                          ) : (
                            <Link to={lesson.to} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-primary/40 text-primary hover:bg-primary/10 transition-all whitespace-nowrap">
                              Start <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProgressRing({ percent }) {
  const r = 34, c = 2 * Math.PI * r;
  return (
    <div className="relative w-20 h-20 shrink-0">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r={r} fill="none" stroke="hsl(var(--secondary))" strokeWidth="6" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="hsl(var(--primary))" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (percent / 100) * c} className="transition-all" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center font-bold text-primary">{percent}%</div>
    </div>
  );
}