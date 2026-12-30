import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import { reportAIReply } from '@/lib/aiClient';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

// The ids must match REASONS in server/report.js
const REASONS = [
  ['offensive', 'Offensive or inappropriate'],
  ['harmful', 'Harmful or unsafe advice'],
  ['incorrect', 'Wrong chess information'],
  ['bad_move', 'Illegal move or wrong notation'],
  ['off_topic', 'Off topic or did not answer'],
  ['other', 'Something else'],
];

/** Lets a player flag an AI reply without leaving the app. */
export default function ReportButton({ source, reply, prompt }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [state, setState] = useState('idle'); // idle | sending | done | error

  const send = async () => {
    setState('sending');
    try {
      await reportAIReply({ source, reply, prompt, reason, details });
      setState('done');
      setOpen(false);
    } catch {
      setState('error');
    }
  };

  if (state === 'done') return <p className="mt-2 text-sm text-amber-300">Reported. Thank you.</p>;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="mt-2 flex items-center gap-2 rounded-lg border border-amber-400 bg-amber-400/10 px-3 py-2 text-sm font-bold text-amber-300"
      >
        <Flag className="w-4 h-4" />
        Report
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[6%] translate-y-0 max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Report this reply</DialogTitle>
            <DialogDescription>Choose a reason.</DialogDescription>
          </DialogHeader>

          <div>
            {REASONS.map(([id, label]) => (
              <label key={id} className="flex items-center gap-3 py-2 text-sm">
                <input
                  type="radio"
                  name="report-reason"
                  value={id}
                  checked={reason === id}
                  onChange={() => setReason(id)}
                  className="w-5 h-5 accent-amber-400"
                />
                {label}
              </label>
            ))}
          </div>

          <textarea
            value={details}
            onChange={e => setDetails(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Tell us more (optional)"
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
          />

          {state === 'error' && <p className="text-sm text-red-400">Couldn&apos;t send. Please try again.</p>}

          <button
            onClick={send}
            disabled={!reason || state === 'sending'}
            className="w-full rounded-lg bg-amber-400 py-3 text-sm font-bold text-black disabled:opacity-40"
          >
            {state === 'sending' ? 'Sending…' : 'Send report'}
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
