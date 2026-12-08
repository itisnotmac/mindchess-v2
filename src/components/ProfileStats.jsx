import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { STAT_DEFS } from '@/lib/stats';

export default function ProfileStats({ profile, className = '' }) {
  const data = profile || {};
  const navigate = useNavigate();
  return (
    <TooltipProvider delayDuration={150}>
      <div className={`grid grid-cols-2 md:grid-cols-4 gap-3 ${className}`}>
        {STAT_DEFS.map((s) => (
          <Tooltip key={s.label}>
            <TooltipTrigger asChild>
              <div
                onClick={() => s.link && navigate(s.link)}
                className={`bg-card border border-border rounded-xl px-2 py-3 text-center teal-border-glow transition-all
                  ${s.link ? 'cursor-pointer hover:border-primary/60 hover:bg-primary/5 active:scale-95' : 'cursor-help'}`}
              >
                <s.icon className={`w-5 h-5 mx-auto mb-1.5 ${s.color}`} />
                <div className="text-xl font-bold leading-none">{s.value(data)}</div>
                <div className="text-[10px] md:text-xs text-muted-foreground mt-1.5 leading-tight">{s.label}</div>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[220px] text-center">
              {s.tooltip}{s.link ? ' Tap to go there.' : ''}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}