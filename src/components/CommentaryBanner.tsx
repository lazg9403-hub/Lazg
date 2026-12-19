import React, { useEffect, useState } from 'react';
import type { CommentaryMessage } from '../types/game';
import { Award, ShieldAlert, Sparkles, Volume2, Zap } from 'lucide-react';

interface CommentaryBannerProps {
  commentary: CommentaryMessage | null;
}

export const CommentaryBanner: React.FC<CommentaryBannerProps> = ({ commentary }) => {
  const [displayCommentary, setDisplayCommentary] = useState<CommentaryMessage | null>(null);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (!commentary) return;
    if (commentary.id === displayCommentary?.id) return;

    setAnimating(false);
    const timer = setTimeout(() => {
      setDisplayCommentary(commentary);
      setAnimating(true);
    }, 50);

    return () => clearTimeout(timer);
  }, [commentary, displayCommentary?.id]);

  if (!displayCommentary) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'goal':
        return <Award className="w-5 h-5 text-amber-400 shrink-0 animate-bounce" />;
      case 'save':
        return <ShieldAlert className="w-5 h-5 text-cyan-400 shrink-0" />;
      case 'post':
        return <Zap className="w-5 h-5 text-yellow-400 shrink-0" />;
      case 'milestone':
        return <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />;
      default:
        return <Volume2 className="w-5 h-5 text-emerald-400 shrink-0" />;
    }
  };

  const getBorderColor = (type: string) => {
    switch (type) {
      case 'goal':
        return 'border-amber-500/50 bg-gradient-to-r from-amber-950/60 via-[#121E28]/95 to-[#0B1218]/95 text-amber-100';
      case 'save':
        return 'border-cyan-500/40 bg-gradient-to-r from-cyan-950/50 via-[#121E28]/95 to-[#0B1218]/95 text-cyan-100';
      case 'post':
        return 'border-yellow-500/40 bg-gradient-to-r from-yellow-950/50 via-[#121E28]/95 to-[#0B1218]/95 text-yellow-100';
      default:
        return 'border-emerald-500/40 bg-gradient-to-r from-emerald-950/40 via-[#121E28]/95 to-[#0B1218]/95 text-emerald-100';
    }
  };

  return (
    <div className="w-full flex justify-center px-4 py-1.5 transition-all duration-300 pointer-events-none">
      <div
        className={`flex items-center gap-3 px-5 py-2.5 rounded-xl border shadow-xl backdrop-blur-md max-w-2xl w-full transition-all duration-300 transform ${
          animating ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-2 scale-98'
        } ${getBorderColor(displayCommentary.type)}`}
        dir="rtl"
      >
        <div className="p-1.5 rounded-lg bg-black/40 border border-white/10 shrink-0">
          {getIcon(displayCommentary.type)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-emerald-400/90 font-mono">
              تحليل تكتيكي مباشر
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-[11px] text-slate-400 font-mono">التعليق الصوتي الميداني</span>
          </div>
          <p className="text-sm font-medium leading-relaxed tracking-wide text-slate-100 drop-shadow-sm">
            {displayCommentary.text}
          </p>
        </div>
      </div>
    </div>
  );
};
