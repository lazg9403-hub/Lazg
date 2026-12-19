import React, { useState } from 'react';
import { Globe, Plus, Users, Play, Shield, ArrowRight, CheckCircle2, MessageSquare } from 'lucide-react';
import type { OnlineRoom, TeamConfig } from '../types/game';

interface OnlineLobbyModalProps {
  isOpen: boolean;
  onClose: () => void;
  homeTeam: TeamConfig;
  onStartOnlineMatch: (room: OnlineRoom) => void;
}

const INITIAL_ROOMS: OnlineRoom[] = [
  {
    id: 'room-1',
    name: 'بطولة كأس الميدان الكبرى',
    hostName: 'كابتن فيصل',
    guestName: 'أبو ريان',
    status: 'waiting',
    homeTeamName: 'الرياض',
    awayTeamName: 'جدة',
    scoreHome: 0,
    scoreAway: 0,
  },
  {
    id: 'room-2',
    name: 'تحدي الكلاسيكو الدولي',
    hostName: 'سلطان 99',
    status: 'waiting',
    homeTeamName: 'العاصمة',
    awayTeamName: 'الساحل',
    scoreHome: 0,
    scoreAway: 0,
  },
];

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  isOpen,
  onClose,
  homeTeam,
  onStartOnlineMatch,
}) => {
  const [rooms, setRooms] = useState<OnlineRoom[]>(INITIAL_ROOMS);
  const [activeTab, setActiveTab] = useState<'rooms' | 'create'>('rooms');
  const [newRoomName, setNewRoomName] = useState('غرفة التحدي السريع');
  const [joinedRoom, setJoinedRoom] = useState<OnlineRoom | null>(null);
  const [chatMessages, setChatMessages] = useState<Array<{ sender: string; text: string }>>([
    { sender: 'النظام', text: 'أهلاً بك في ردهة اللعب الجماعي عبر الإنترنت. اختر غرفة أو أنشئ واحدة جديدة!' },
  ]);
  const [inputMsg, setInputMsg] = useState('');

  if (!isOpen) return null;

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const created: OnlineRoom = {
      id: `room-${Date.now()}`,
      name: newRoomName,
      hostName: 'أنت (اللاعب 1)',
      status: 'waiting',
      homeTeamName: homeTeam.name,
      awayTeamName: 'منافس افتراضي',
      scoreHome: 0,
      scoreAway: 0,
    };
    setRooms([created, ...rooms]);
    setJoinedRoom(created);
    setActiveTab('rooms');
  };

  const handleJoin = (room: OnlineRoom) => {
    setJoinedRoom(room);
    setChatMessages((prev) => [
      ...prev,
      { sender: 'النظام', text: `انضممت بنجاح إلى غرفة "${room.name}". في انتظار صافرة البداية!` },
    ]);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;
    setChatMessages((prev) => [...prev, { sender: 'أنت', text: inputMsg }]);
    setInputMsg('');
    setTimeout(() => {
      setChatMessages((prev) => [
        ...prev,
        { sender: 'المنافس', text: 'أهلاً بك! أنا جاهز للمباراة، فلتبدأ المعركة في الميدان!' },
      ]);
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn" dir="rtl">
      <div className="bg-[#0F172A] border border-emerald-500/30 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0B1218]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Globe className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 font-display">ردهة اللعب الجماعي (أونلاين)</h2>
              <p className="text-xs text-slate-400">نافس لاعبين آخرين في مباريات كرة قدم حية عبر الشبكة</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-sm transition-colors"
          >
            إغلاق
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-[#0B1218]/60 px-6 pt-2 gap-4">
          <button
            onClick={() => {
              setActiveTab('rooms');
              setJoinedRoom(null);
            }}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'rooms'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            الغرف المتاحة ({rooms.length})
          </button>
          <button
            onClick={() => setActiveTab('create')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'create'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Plus className="w-4 h-4" />
            إنشاء غرفة جديدة
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {joinedRoom ? (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl bg-emerald-950/30 border border-emerald-500/40 flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono mb-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تم الاتصال بالغرفة بنجاح</span>
                  </div>
                  <h3 className="text-xl font-bold text-white font-display">{joinedRoom.name}</h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    المضيف: {joinedRoom.hostName} · الفريق: {joinedRoom.homeTeamName}
                  </p>
                </div>
                <button
                  onClick={() => onStartOnlineMatch(joinedRoom)}
                  className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all hover:scale-102"
                >
                  <Play className="w-5 h-5 fill-current" />
                  بدء المباراة الآن
                </button>
              </div>

              {/* Chat simulator */}
              <div className="bg-[#0B1218] border border-slate-800 rounded-xl p-4 flex flex-col h-60">
                <div className="flex items-center gap-2 text-xs text-slate-400 pb-2 border-b border-slate-800 mb-3 font-mono">
                  <MessageSquare className="w-4 h-4 text-emerald-400" />
                  <span>دردشة الغرفة الفورية</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2.5 pr-2">
                  {chatMessages.map((msg, idx) => (
                    <div key={idx} className="text-xs">
                      <span className="font-bold text-emerald-400 ml-2">{msg.sender}:</span>
                      <span className="text-slate-200 bg-slate-800/80 px-2.5 py-1 rounded-lg inline-block mt-0.5">
                        {msg.text}
                      </span>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleSendChat} className="mt-3 flex gap-2 pt-2 border-t border-slate-800">
                  <input
                    type="text"
                    value={inputMsg}
                    onChange={(e) => setInputMsg(e.target.value)}
                    placeholder="اكتب رسالة للخصم..."
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition-colors"
                  >
                    إرسال
                  </button>
                </form>
              </div>
            </div>
          ) : activeTab === 'rooms' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="bg-[#121E28]/80 border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-4 flex flex-col justify-between transition-all group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 font-mono font-semibold">
                        {room.status === 'waiting' ? 'في الانتظار' : 'جارية'}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">المضيف: {room.hostName}</span>
                    </div>
                    <h4 className="text-base font-bold text-white font-display group-hover:text-emerald-300 transition-colors">
                      {room.name}
                    </h4>
                    <div className="flex items-center gap-2 mt-2 text-xs text-slate-300">
                      <Shield className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{room.homeTeamName} ضد {room.awayTeamName}</span>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-xs text-slate-400">2 لاعباً متصلاً</span>
                    <button
                      onClick={() => handleJoin(room)}
                      className="px-4 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white text-xs font-bold border border-emerald-500/30 transition-all flex items-center gap-1.5"
                    >
                      <span>انضمام</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <form onSubmit={handleCreateRoom} className="space-y-4 max-w-lg mx-auto py-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 font-mono">
                  اسم غرفة التحدي
                </label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  className="w-full bg-[#121E28] border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 font-mono">
                  فريقك المختار
                </label>
                <div className="p-3 rounded-xl bg-[#121E28] border border-slate-700 flex items-center gap-3">
                  <div
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: homeTeam.primaryColor }}
                  />
                  <span className="text-sm font-bold text-white">{homeTeam.name}</span>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-lg shadow-emerald-600/30 transition-all"
              >
                إنشاء الغرفة وبدء الاستضافة
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
