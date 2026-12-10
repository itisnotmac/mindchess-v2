import { useRoomBackground } from '@/hooks/useRoomBackground';
import React, { useState, useEffect } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import { Capacitor } from '@capacitor/core';

// Shown only outside the native app (browser/dev). Inside the app the real
// versionName/versionCode from android/app/build.gradle is read at runtime,
// so this never needs to be bumped for a release.
const WEB_FALLBACK_VERSION = 'web';

export default function About() {
  useRoomBackground('room-forge');
  const [appVersion, setAppVersion] = useState(WEB_FALLBACK_VERSION);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    import('@capacitor/app')
      .then(({ App }) => App.getInfo())
      .then((info) => setAppVersion(`${info.version} (${info.build})`))
      .catch(() => {});
  }, []);

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Crown className="w-8 h-8 text-primary teal-text-glow" />
        <h1 className="text-3xl md:text-4xl font-bold text-primary teal-text-glow">About Mind Chess</h1>
      </div>

      <div className="space-y-5 text-foreground/90 leading-relaxed">
        <p>
          Mind Chess is a dedicated chess training platform built for players who want to improve through
          focused, deliberate practice. From the team that brought you <em>Reel Chess</em>, Mind Chess brings
          the same love of the game into a structured learning environment. Whether you are picking up the
          pieces for the first time or sharpening your tactics before a tournament, every module is designed
          to make real improvement feel natural and rewarding. We are just getting started but our vision is
          to one day be the internet's most robust collection of Chess training and knowledge. THE place to 
          come if you want to learn about the game or hone your skills. We hope you come along with us on our
          journey to make it to where we want to be. 
        </p>

        <p>
          The app is built around several core training modules. <strong className="text-primary"> Play vs AI </strong> 
          lets you test your skills against five difficulty levels, each paired with live coaching feedback so
          every game becomes a lesson. The <strong className="text-primary"> Tactics Trainer </strong> serves
          verified, engine-checked puzzles across forks, pins, skewers, discovered attacks, and mating
          patterns — each with a rich explanation that teaches the <em>why</em>, not just the move. The 
          <strong className="text-primary"> Openings </strong> walks you through major openings and
          their key variations, while the <strong className="text-primary"> Endgame Lab </strong> helps you
          master the critical techniques that decide close games.The <strong className="text-primary"> Analyze </strong> 
          section lets you review your match, move by move with our chess god AI bot giving you play by play commentary
          on whether your move was a good move, or if you could have made a better decision.
          The <strong className="text-primary"> Library </strong> section has some of the most historically 
          famous chess matches in human history and you can study those matches move by move, allowing you
          a unique opportunity to get inside the head of some of history's greatest grand masters.
          The <strong className="text-primary"> Learn </strong> section offers various puzzles and various
          paths for you to take to increase your knowledge in a new exciting way that you may not have 
          experienced otherwise. Give it a shot to really kickstart your skill growth in a major way!
        </p>

        <p>
          Mind Chess is for anyone who wants to get better at chess — club players, casual enthusiasts, and
          ambitious improvers alike. We believe great chess instruction should explain the ideas behind the
          moves, track your progress honestly, and never waste your time with broken or unclear material.
          That commitment to quality is why every puzzle in our database is validated by a real chess engine
          before it ever reaches you.
        </p>

        <p>
          Mind Chess is built by a small, independent team that lives and breathes chess. We are constantly
          expanding the curriculum, adding new puzzles, and refining the coaching experience. Your progress,
          your streaks, and your rating all live in one place — so you can see exactly how far you have come
          and what to study next. We are just getting started, and we would love for you to grow with us.
        </p>
      </div>

      <div className="flex items-center justify-between mt-8">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="w-4 h-4 text-primary" />
          <span>From the team behind Reel Chess — Let's Chess!</span>
        </div>
        <span className="text-xs text-muted-foreground/50 font-mono">v{appVersion}</span>
      </div>
    </div>
  );
}