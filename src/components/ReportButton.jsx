import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import { reportAIReply } from '@/lib/aiClient';

/** Lets a player flag an AI reply without leaving the app. */
export default function ReportButton({ source, reply, prompt }) {
  const [state, setState] = useState('idle'); // idle | confirm | sending | done | error

  const send = async () => {
    setState('sending');
    try {
      await reportAIReply({ source, reply, prompt });
      setState('done');
    } catch {
      setState('error');
    }
  };

  if (state === 'done') return <p className="mt-1 text-xs text-muted-foreground">Reported. Thank you.</p>;
  if (state === 'sending') return <p className="mt-1 text-xs text-muted-foreground">Sending…</p>;

  if (state === 'confirm') {
    return (
      <div className="mt-1 flex items-center gap-3 text-xs">
        <span className="text-muted-foreground">Report this reply as offensive or wrong?</span>
        <button onClick={send} className="py-2 font-bold text-primary">Report</button>
        <button onClick={() => setState('idle')} className="py-2 text-muted-foreground">Cancel</button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setState('confirm')}
      className="mt-1 py-1 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
    >
      <Flag className="w-3 h-3" />
      {state === 'error' ? "Couldn't send. Tap to try again" : 'Report'}
    </button>
  );
}
